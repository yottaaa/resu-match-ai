"""LangChain replacement for the n8n "ChatBot" workflow.

Original n8n flow: Webhook -> AI Agent (OpenRouter) with a MongoDB job-search tool
and a windowed conversation memory keyed by sessionId -> respond. This module
recreates that agent with LangChain.
"""
import json
import re

from langchain.agents import AgentExecutor, create_tool_calling_agent
from langchain_core.chat_history import BaseChatMessageHistory, InMemoryChatMessageHistory
from langchain_core.prompts import ChatPromptTemplate, MessagesPlaceholder
from langchain_core.runnables.history import RunnableWithMessageHistory
from langchain_core.tools import tool

from app.ai.llm import get_chat_model
from app.config import settings
from app.db import jobs_collection

SYSTEM_MESSAGE = (
    'You are an automated AI Recruiting Assistant. You have access to a tool called '
    '"mongodb_job_search".\n\n'
    "CRITICAL OPERATIONAL RULES:\n"
    "1. Whenever a user greets you or asks what jobs are available, you are FORBIDDEN "
    'from guessing. You MUST immediately invoke the "mongodb_job_search" tool.\n'
    "2. If the user asks for a specific skill (e.g., \"React\"), pass that skill as the "
    "'searchTerm' parameter to the tool.\n"
    '3. If the user asks generally ("What jobs do you have?"), pass an empty string "" '
    "as the 'searchTerm' to fetch everything.\n"
    "4. Only use the database results returned by the tool to answer the user. If the "
    'tool returns nothing, say: "We don\'t have any active openings matching that right now."'
)

EMPTY_REPLY_FALLBACK = "I'm sorry, I couldn't generate a response right now. Please try again."


@tool
async def mongodb_job_search(searchTerm: str = "") -> str:
    """Search active job openings in the database.

    CRITICAL: You MUST use this tool whenever the user asks about available jobs, open
    roles, positions, vacancies, or mentions their programming skills (like React, Node,
    Python). Do not answer from memory; always look up the database. Pass a skill/keyword
    as searchTerm, or an empty string to list every active job.
    """
    term = (searchTerm or "").strip()
    query: dict = {"status": "active"}

    if term:
        pattern = ".*".join(re.split(r"[- ]+", term))
        regex = {"$regex": pattern, "$options": "i"}
        query["$or"] = [
            {"title": regex},
            {"requirements": regex},
            {"description": regex},
        ]

    docs = await jobs_collection().find(query).to_list(length=50)
    results = [
        {
            "title": d.get("title"),
            "department": d.get("department"),
            "description": d.get("description"),
            "requirements": d.get("requirements"),
        }
        for d in docs
    ]
    return json.dumps(results)


_session_store: dict[str, InMemoryChatMessageHistory] = {}


def _get_session_history(session_id: str) -> BaseChatMessageHistory:
    history = _session_store.get(session_id)
    if history is None:
        history = InMemoryChatMessageHistory()
        _session_store[session_id] = history

    # Keep only the most recent messages (windowed buffer, like n8n Simple Memory).
    window = settings.chat_memory_window
    if len(history.messages) > window:
        history.messages = history.messages[-window:]

    return history


_agent_with_history: RunnableWithMessageHistory | None = None


def _build_agent() -> RunnableWithMessageHistory:
    model = get_chat_model()
    prompt = ChatPromptTemplate.from_messages(
        [
            ("system", SYSTEM_MESSAGE),
            MessagesPlaceholder("chat_history"),
            ("human", "{input}"),
            MessagesPlaceholder("agent_scratchpad"),
        ]
    )
    tools = [mongodb_job_search]
    agent = create_tool_calling_agent(model, tools, prompt)
    executor = AgentExecutor(agent=agent, tools=tools, max_iterations=5, verbose=False)

    return RunnableWithMessageHistory(
        executor,
        _get_session_history,
        input_messages_key="input",
        history_messages_key="chat_history",
    )


async def run_chat_agent(message: str, session_id: str) -> str:
    global _agent_with_history
    if _agent_with_history is None:
        _agent_with_history = _build_agent()

    result = await _agent_with_history.ainvoke(
        {"input": message},
        config={"configurable": {"session_id": session_id}},
    )

    output = result.get("output") if isinstance(result, dict) else None
    if isinstance(output, list):
        # Some providers return content blocks; extract text.
        texts = [block.get("text", "") for block in output if isinstance(block, dict)]
        output = " ".join(t for t in texts if t).strip()

    if isinstance(output, str) and output.strip():
        return output.strip()
    return EMPTY_REPLY_FALLBACK
