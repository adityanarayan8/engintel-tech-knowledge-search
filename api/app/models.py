from pydantic import BaseModel, Field

class EmbedRequest(BaseModel):
    text: str = Field(min_length=1, max_length=8000)

class EmbedResponse(BaseModel):
    embedding: list[float]
    dimensions: int
    model: str

class BatchRequest(BaseModel):
    texts: list[str] = Field(min_length=1, max_length=512)

class BatchResponse(BaseModel):
    embeddings: list[list[float]]
    dimensions: int
    count: int
    model: str

class Health(BaseModel):
    status: str
    model: str
    dimensions: int
    device: str

class Live(BaseModel):
    status: str

class Root(BaseModel):
    service: str
    model: str
    dimensions: int | None = None
