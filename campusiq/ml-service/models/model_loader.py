"""
CampusIQ Model Registry - Lazy Loading with Singleton Pattern
==============================================================
Manages all ML model lifecycles with:
- Lazy loading (models loaded on first use)
- Singleton pattern (one instance per model)
- Device detection (CPU/GPU)
- Memory-efficient cleanup
"""

import os
import logging
from typing import Optional, List

import torch

logger = logging.getLogger("campusiq-ml.models")


class ModelRegistry:
    """
    Centralized model registry with lazy loading and caching.
    All models are loaded once and reused across requests.
    """

    _instance: Optional["ModelRegistry"] = None

    def __new__(cls):
        """Singleton pattern - only one registry instance exists."""
        if cls._instance is None:
            cls._instance = super().__new__(cls)
            cls._instance._initialized = False
        return cls._instance

    def __init__(self):
        if self._initialized:
            return
        self._initialized = True

        # Device detection
        self.device = "cuda" if torch.cuda.is_available() else "cpu"
        logger.info(f"🖥️  Model device: {self.device}")

        # Model cache slots
        self._embedding_model = None
        self._ner_tokenizer = None
        self._ner_model = None
        self._t5_tokenizer = None
        self._t5_model = None
        self._nli_model = None
        self._spacy_nlp = None

        # Model names (configurable via env)
        self.EMBEDDING_MODEL_NAME = os.getenv(
            "EMBEDDING_MODEL", "sentence-transformers/all-MiniLM-L6-v2"
        )
        self.NER_MODEL_NAME = os.getenv(
            "NER_MODEL", "dslim/bert-base-NER"
        )
        self.T5_MODEL_NAME = os.getenv(
            "T5_MODEL", "mrm8488/t5-base-finetuned-question-generation-ap"
        )
        self.NLI_MODEL_NAME = os.getenv(
            "NLI_MODEL", "cross-encoder/nli-deberta-v3-small"
        )
        self.SPACY_MODEL_NAME = os.getenv(
            "SPACY_MODEL", "en_core_web_sm"
        )

    # ──────────────────────────────────────────────
    # Embedding Model (all-MiniLM-L6-v2)
    # ──────────────────────────────────────────────

    def get_embedding_model(self):
        """Load sentence-transformers model for text embeddings (384-dim)."""
        if self._embedding_model is None:
            logger.info(f"Loading embedding model: {self.EMBEDDING_MODEL_NAME}")
            from sentence_transformers import SentenceTransformer
            self._embedding_model = SentenceTransformer(
                self.EMBEDDING_MODEL_NAME,
                device=self.device
            )
            logger.info("✅ Embedding model loaded")
        return self._embedding_model

    # ──────────────────────────────────────────────
    # BERT NER Model (dslim/bert-base-NER)
    # ──────────────────────────────────────────────

    def get_ner_pipeline(self):
        """Load BERT NER model for named entity recognition."""
        if self._ner_model is None:
            logger.info(f"Loading NER model: {self.NER_MODEL_NAME}")
            from transformers import AutoTokenizer, AutoModelForTokenClassification, pipeline

            self._ner_tokenizer = AutoTokenizer.from_pretrained(self.NER_MODEL_NAME)
            model = AutoModelForTokenClassification.from_pretrained(self.NER_MODEL_NAME)
            model = model.to(self.device)

            self._ner_model = pipeline(
                "ner",
                model=model,
                tokenizer=self._ner_tokenizer,
                aggregation_strategy="simple",
                device=0 if self.device == "cuda" else -1,
            )
            logger.info("✅ NER model loaded")
        return self._ner_model

    # ──────────────────────────────────────────────
    # T5 Question Generation Model
    # ──────────────────────────────────────────────

    def get_t5_model(self):
        """Load T5 model fine-tuned for question generation."""
        if self._t5_model is None:
            logger.info(f"Loading T5 model: {self.T5_MODEL_NAME}")
            from transformers import AutoTokenizer, AutoModelForSeq2SeqLM

            self._t5_tokenizer = AutoTokenizer.from_pretrained(self.T5_MODEL_NAME)
            self._t5_model = AutoModelForSeq2SeqLM.from_pretrained(self.T5_MODEL_NAME)
            self._t5_model = self._t5_model.to(self.device)
            self._t5_model.eval()
            logger.info("✅ T5 question generation model loaded")
        return self._t5_model, self._t5_tokenizer

    # ──────────────────────────────────────────────
    # DeBERTa NLI Cross-Encoder
    # ──────────────────────────────────────────────

    def get_nli_model(self):
        """Load DeBERTa NLI cross-encoder for answer evaluation."""
        if self._nli_model is None:
            logger.info(f"Loading NLI model: {self.NLI_MODEL_NAME}")
            from sentence_transformers import CrossEncoder
            self._nli_model = CrossEncoder(
                self.NLI_MODEL_NAME,
                device=self.device
            )
            logger.info("✅ NLI cross-encoder model loaded")
        return self._nli_model

    # ──────────────────────────────────────────────
    # spaCy NLP Model
    # ──────────────────────────────────────────────

    def get_spacy_model(self):
        """Load spaCy English model for NLP tasks."""
        if self._spacy_nlp is None:
            logger.info(f"Loading spaCy model: {self.SPACY_MODEL_NAME}")
            import spacy
            try:
                self._spacy_nlp = spacy.load(self.SPACY_MODEL_NAME)
            except OSError:
                logger.warning(
                    f"spaCy model '{self.SPACY_MODEL_NAME}' not found. "
                    "Downloading..."
                )
                from spacy.cli import download
                download(self.SPACY_MODEL_NAME)
                self._spacy_nlp = spacy.load(self.SPACY_MODEL_NAME)
            logger.info("✅ spaCy model loaded")
        return self._spacy_nlp

    # ──────────────────────────────────────────────
    # Registry Status & Cleanup
    # ──────────────────────────────────────────────

    def get_loaded_models(self) -> List[str]:
        """Return list of currently loaded model names."""
        loaded = []
        if self._embedding_model is not None:
            loaded.append("embedding:all-MiniLM-L6-v2")
        if self._ner_model is not None:
            loaded.append("ner:bert-base-NER")
        if self._t5_model is not None:
            loaded.append("t5:question-generation")
        if self._nli_model is not None:
            loaded.append("nli:deberta-v3-small")
        if self._spacy_nlp is not None:
            loaded.append("spacy:en_core_web_sm")
        return loaded

    def cleanup(self):
        """Release all models from memory."""
        logger.info("Cleaning up model registry...")
        self._embedding_model = None
        self._ner_model = None
        self._ner_tokenizer = None
        self._t5_model = None
        self._t5_tokenizer = None
        self._nli_model = None
        self._spacy_nlp = None

        if self.device == "cuda":
            torch.cuda.empty_cache()
        
        logger.info("✅ Models cleaned up")
