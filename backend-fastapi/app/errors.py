from fastapi import Request
from fastapi.responses import JSONResponse


class AppError(Exception):
    """Mirror of the Express `AppError`; carries an HTTP status + message."""

    def __init__(self, status_code: int, message: str) -> None:
        super().__init__(message)
        self.status_code = status_code
        self.message = message


async def app_error_handler(_request: Request, exc: AppError) -> JSONResponse:
    return JSONResponse(status_code=exc.status_code, content={"error": exc.message})


async def unhandled_error_handler(_request: Request, exc: Exception) -> JSONResponse:
    print(f"Unhandled error: {exc!r}")
    return JSONResponse(status_code=500, content={"error": "Internal server error"})
