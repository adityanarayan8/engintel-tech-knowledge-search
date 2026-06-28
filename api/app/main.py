import os
from contextlib import asynccontextmanager

import torch
from fastapi import FastAPI, HTTPException
from sentence_transformers import SentenceTransformer

from .models import BatchRequest, BatchResponse, EmbedRequest, EmbedResponse, Health, Live, Root

name = os.getenv("MODEL_NAME", "sentence-transformers/all-MiniLM-L6-v2")
state = {}

threads = int(os.getenv("TORCH_THREADS", "0"))

@asynccontextmanager
async def lifespan(app: FastAPI):
    if threads > 0:
        torch.set_num_threads(threads)
    model = SentenceTransformer(name)
    state["model"] = model
    state["dims"] = model.get_sentence_embedding_dimension()
    yield
    state.clear()

app = FastAPI(title="EDKS Embedding Service", version="1.0.0", lifespan=lifespan)

def encode(texts):
    model = state.get("model")
    if model is None:
        raise HTTPException(status_code=503, detail="model not loaded")

    return model.encode(texts, normalize_embeddings=True, convert_to_numpy=True)

@app.get("/", response_model=Root)
def root():
    return Root(service="engintel-embeddings", model=name, dimensions=state.get("dims"))

@app.get("/health", response_model=Health)
def health():
    model = state.get("model")
    if model is None:
        raise HTTPException(status_code=503, detail="model not loaded")
    return Health(status="ok", model=name, dimensions=state["dims"], device=str(model.device))

@app.get("/health/live", response_model=Live)
def live():

    return Live(status="ok")

@app.get("/health/ready", response_model=Health)
def ready():
    return health()

@app.post("/embed", response_model=EmbedResponse)
def embed(req: EmbedRequest):
    if not req.text.strip():
        raise HTTPException(status_code=422, detail="text must not be blank")
    vec = encode([req.text])[0]
    return EmbedResponse(embedding=vec.tolist(), dimensions=len(vec), model=name)

@app.post("/embed/batch", response_model=BatchResponse)
def batch(req: BatchRequest):
    if any(not t.strip() for t in req.texts):
        raise HTTPException(status_code=422, detail="texts must not contain blank entries")
    vecs = encode(req.texts)
    return BatchResponse(
        embeddings=[v.tolist() for v in vecs],
        dimensions=vecs.shape[1],
        count=len(vecs),
        model=name,
    )
