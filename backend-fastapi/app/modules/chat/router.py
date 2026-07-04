from fastapi import APIRouter

from app.ai.chat_agent import run_chat_agent
from app.ai.llm import LLMNotConfiguredError
from app.errors import AppError
from app.schemas import ChatMessageRequest, ChatMessageResponse

router = APIRouter(prefix="/api/chat", tags=["chat"])


@router.post("/message", response_model=ChatMessageResponse)
async def send_message(body: ChatMessageRequest) -> ChatMessageResponse:
    message = body.message.strip()
    session_id = body.sessionId.strip()

    if not message:
        raise AppError(400, "message is required")
    if not session_id:
        raise AppError(400, "sessionId is required")

    try:
        text = await run_chat_agent(message, session_id)
    except LLMNotConfiguredError as error:
        raise AppError(503, str(error))
    except Exception:  # noqa: BLE001
        raise AppError(502, "Failed to generate a chat response")

    return ChatMessageResponse(text=text, sessionId=session_id)
