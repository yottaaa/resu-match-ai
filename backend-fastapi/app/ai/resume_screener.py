"""LangChain replacement for the n8n "Resume Screener Pipeline" workflow.

Original n8n flow: Webhook -> Extract text from PDF -> fetch job from MongoDB ->
LLM agent scores the resume -> normalise JSON -> respond. This module performs the
same evaluation in-process.
"""
import json
import re
from typing import Any

from langchain_core.messages import HumanMessage
from pypdf import PdfReader

from app.ai.llm import get_chat_model

SCREENER_PROMPT = """You are an expert technical recruiter ATS screening agent. Your goal is to analyze the candidate's resume text against a specific job description.

CRITICAL DATA TO ASSESS:
1. Job Details: {description}
2. Job Requirements: {requirements}
3. Candidate Resume Text: {resume_text}

INSTRUCTIONS:
1. Compare the technical skills, tools, and years of experience mentioned in the resume against the target job requirements.
2. Calculate an objective score between 0 and 100 based on the match.
3. If the score is {threshold} or higher, the final decision is "matched". Otherwise, it is "rejected".

CRITICAL: You must return your final answer STRICTLY as a raw, valid JSON object. Do not wrap the JSON in markdown code fences (like ```json).

EXPECTED OUTPUT FORMAT:
{{
  "score": 85,
  "decision": "matched",
  "reason": "The candidate has strong React and TypeScript experience matching the job description perfectly."
}}"""


def extract_pdf_text(resume_path: str) -> str:
    reader = PdfReader(resume_path)
    parts: list[str] = []
    for page in reader.pages:
        text = page.extract_text() or ""
        if text.strip():
            parts.append(text)
    return "\n".join(parts).strip()


def _parse_ai_json(raw: str) -> dict[str, Any]:
    try:
        return json.loads(raw)
    except json.JSONDecodeError:
        pass

    cleaned = re.sub(r"```json|```", "", raw).strip()
    try:
        return json.loads(cleaned)
    except json.JSONDecodeError:
        pass

    match = re.search(r"\{.*\}", cleaned, re.DOTALL)
    if match:
        return json.loads(match.group(0))

    raise ValueError(f"Could not parse AI response as JSON: {raw[:200]}")


def _coerce_score(value: Any) -> float | None:
    if isinstance(value, (int, float)):
        score = float(value)
    elif isinstance(value, str) and value.strip():
        try:
            score = float(value)
        except ValueError:
            return None
    else:
        return None
    return max(0.0, min(100.0, score))


async def screen_resume(
    *,
    resume_path: str,
    description: str,
    requirements: str,
    threshold: int,
) -> dict[str, Any]:
    """Return {"score": float, "decision": str, "reason": str} for a resume."""
    resume_text = extract_pdf_text(resume_path)
    if not resume_text:
        resume_text = "(No extractable text found in the resume PDF.)"

    prompt = SCREENER_PROMPT.format(
        description=description,
        requirements=requirements,
        resume_text=resume_text,
        threshold=threshold,
    )

    model = get_chat_model()
    response = await model.ainvoke([HumanMessage(content=prompt)])
    raw = response.content if isinstance(response.content, str) else str(response.content)

    parsed = _parse_ai_json(raw)
    score = _coerce_score(parsed.get("score"))
    reason = parsed.get("reason")
    decision = str(parsed.get("decision", "")).lower().strip()

    if score is None:
        score = 0.0

    # Enforce the threshold rule regardless of the model's stated decision.
    if decision not in {"matched", "rejected"}:
        decision = "matched" if score >= threshold else "rejected"

    return {
        "score": score,
        "decision": decision,
        "reason": reason if isinstance(reason, str) else None,
    }
