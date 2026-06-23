"""
Embedding Cache Utility
========================
Simple file-based cache for computed embeddings.
Avoids redundant model inference for repeated inputs.
"""

import os
import json
import hashlib
import logging
from typing import Optional, List
from pathlib import Path

import numpy as np

logger = logging.getLogger("campusiq-ml.cache")

# Default cache directory
CACHE_DIR = os.getenv("EMBEDDING_CACHE_DIR", "/tmp/campusiq_embedding_cache")


class EmbeddingCache:
    """
    File-based embedding cache using content hashing.
    
    Stores embeddings as numpy arrays keyed by SHA-256 hash of input text.
    """

    def __init__(self, cache_dir: str = CACHE_DIR, max_size_mb: int = 500):
        """
        Initialize the embedding cache.
        
        Args:
            cache_dir: Directory to store cached embeddings.
            max_size_mb: Maximum cache size in MB before eviction.
        """
        self.cache_dir = Path(cache_dir)
        self.cache_dir.mkdir(parents=True, exist_ok=True)
        self.max_size_bytes = max_size_mb * 1024 * 1024
        
        # In-memory LRU for hot embeddings
        self._memory_cache: dict = {}
        self._memory_max = 1000  # Max items in memory

        logger.info(f"Embedding cache initialized at {self.cache_dir}")

    def _hash_text(self, text: str) -> str:
        """Generate SHA-256 hash for cache key."""
        return hashlib.sha256(text.encode("utf-8")).hexdigest()

    def _get_cache_path(self, key: str) -> Path:
        """Get file path for a cache key (uses subdirectories for distribution)."""
        subdir = key[:2]
        return self.cache_dir / subdir / f"{key}.npy"

    def get(self, text: str) -> Optional[np.ndarray]:
        """
        Retrieve cached embedding for text.
        
        Args:
            text: Input text that was embedded.
            
        Returns:
            Numpy array of embedding, or None if not cached.
        """
        key = self._hash_text(text)
        
        # Check memory cache first
        if key in self._memory_cache:
            return self._memory_cache[key]
        
        # Check disk cache
        cache_path = self._get_cache_path(key)
        if cache_path.exists():
            try:
                embedding = np.load(str(cache_path))
                # Promote to memory cache
                self._memory_cache[key] = embedding
                self._evict_memory_if_needed()
                return embedding
            except Exception as e:
                logger.warning(f"Failed to load cached embedding: {e}")
                cache_path.unlink(missing_ok=True)
        
        return None

    def put(self, text: str, embedding: np.ndarray) -> None:
        """
        Store embedding in cache.
        
        Args:
            text: Input text that was embedded.
            embedding: Numpy array of the embedding vector.
        """
        key = self._hash_text(text)
        
        # Store in memory
        self._memory_cache[key] = embedding
        self._evict_memory_if_needed()
        
        # Store on disk
        cache_path = self._get_cache_path(key)
        try:
            cache_path.parent.mkdir(parents=True, exist_ok=True)
            np.save(str(cache_path), embedding)
        except Exception as e:
            logger.warning(f"Failed to cache embedding to disk: {e}")

    def get_batch(self, texts: List[str]) -> tuple:
        """
        Check cache for a batch of texts.
        
        Args:
            texts: List of input texts.
            
        Returns:
            Tuple of (cached_embeddings dict, uncached_texts list, uncached_indices list)
        """
        cached = {}
        uncached_texts = []
        uncached_indices = []
        
        for i, text in enumerate(texts):
            embedding = self.get(text)
            if embedding is not None:
                cached[i] = embedding
            else:
                uncached_texts.append(text)
                uncached_indices.append(i)
        
        return cached, uncached_texts, uncached_indices

    def put_batch(self, texts: List[str], embeddings: np.ndarray) -> None:
        """
        Store a batch of embeddings.
        
        Args:
            texts: List of input texts.
            embeddings: 2D numpy array of embeddings.
        """
        for text, embedding in zip(texts, embeddings):
            self.put(text, embedding)

    def _evict_memory_if_needed(self):
        """Evict oldest entries if memory cache exceeds limit."""
        if len(self._memory_cache) > self._memory_max:
            # Remove oldest 20% of entries
            keys_to_remove = list(self._memory_cache.keys())[
                : int(self._memory_max * 0.2)
            ]
            for key in keys_to_remove:
                del self._memory_cache[key]

    def get_stats(self) -> dict:
        """Get cache statistics."""
        disk_files = 0
        disk_size = 0
        
        for path in self.cache_dir.rglob("*.npy"):
            disk_files += 1
            disk_size += path.stat().st_size
        
        return {
            "memory_entries": len(self._memory_cache),
            "disk_entries": disk_files,
            "disk_size_mb": round(disk_size / (1024 * 1024), 2),
            "max_size_mb": self.max_size_bytes / (1024 * 1024),
        }

    def clear(self):
        """Clear all cached embeddings."""
        self._memory_cache.clear()
        import shutil
        if self.cache_dir.exists():
            shutil.rmtree(self.cache_dir)
            self.cache_dir.mkdir(parents=True, exist_ok=True)
        logger.info("Embedding cache cleared")
