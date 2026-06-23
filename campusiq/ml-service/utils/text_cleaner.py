"""
Text Preprocessing Utilities
==============================
Provides text cleaning, tokenization, and chunking for ML pipelines.
"""

import re
import logging
from typing import List

logger = logging.getLogger("campusiq-ml.text")


def clean_text(text: str) -> str:
    """
    Clean and normalize raw text.
    
    Operations:
    - Remove excessive whitespace
    - Remove special characters (keep alphanumeric + basic punctuation)
    - Normalize unicode
    - Strip leading/trailing whitespace
    
    Args:
        text: Raw input text.
        
    Returns:
        Cleaned text string.
    """
    if not text:
        return ""
    
    # Normalize unicode characters
    text = text.encode("ascii", errors="ignore").decode("ascii")
    
    # Remove URLs
    text = re.sub(r"https?://\S+|www\.\S+", "", text)
    
    # Remove email addresses (preserve for NER, but clean for embeddings)
    # text = re.sub(r"\S+@\S+\.\S+", "", text)
    
    # Replace multiple newlines with single
    text = re.sub(r"\n{3,}", "\n\n", text)
    
    # Replace multiple spaces with single
    text = re.sub(r"[ \t]{2,}", " ", text)
    
    # Remove non-printable characters
    text = re.sub(r"[^\x20-\x7E\n]", "", text)
    
    return text.strip()


def chunk_text(text: str, chunk_size: int = 300, overlap: int = 50) -> List[str]:
    """
    Split text into overlapping chunks by approximate token count.
    
    Uses word-based splitting (approximation: 1 word ≈ 1.3 tokens).
    Chunks at sentence boundaries when possible.
    
    Args:
        text: Input text to chunk.
        chunk_size: Target number of tokens per chunk.
        overlap: Number of overlapping tokens between chunks.
        
    Returns:
        List of text chunks.
    """
    if not text:
        return []
    
    # Split into sentences
    sentences = tokenize_sentences(text)
    
    if not sentences:
        return [text[:chunk_size * 5]]  # Fallback: character-based
    
    chunks = []
    current_chunk: List[str] = []
    current_word_count = 0
    
    # Approximate: 1 word ≈ 1.3 tokens
    word_limit = int(chunk_size / 1.3)
    overlap_words = int(overlap / 1.3)
    
    for sentence in sentences:
        sentence_words = len(sentence.split())
        
        if current_word_count + sentence_words > word_limit and current_chunk:
            # Save current chunk
            chunks.append(" ".join(current_chunk))
            
            # Keep overlap from end of current chunk
            overlap_chunk: List[str] = []
            overlap_count = 0
            for s in reversed(current_chunk):
                s_words = len(s.split())
                if overlap_count + s_words > overlap_words:
                    break
                overlap_chunk.insert(0, s)
                overlap_count += s_words
            
            current_chunk = overlap_chunk
            current_word_count = overlap_count
        
        current_chunk.append(sentence)
        current_word_count += sentence_words
    
    # Don't forget the last chunk
    if current_chunk:
        chunks.append(" ".join(current_chunk))
    
    return chunks


def tokenize_sentences(text: str) -> List[str]:
    """
    Split text into sentences using regex-based heuristics.
    
    Handles common abbreviations and edge cases.
    
    Args:
        text: Input text.
        
    Returns:
        List of sentences.
    """
    if not text:
        return []
    
    # Common abbreviations that shouldn't trigger sentence splits
    abbreviations = {
        "Mr.", "Mrs.", "Ms.", "Dr.", "Prof.", "Sr.", "Jr.",
        "Inc.", "Ltd.", "Corp.", "Co.", "vs.", "etc.", "i.e.",
        "e.g.", "al.", "Fig.", "fig.", "eq.", "Eq.",
    }
    
    # Protect abbreviations
    protected = text
    for abbr in abbreviations:
        protected = protected.replace(abbr, abbr.replace(".", "<DOT>"))
    
    # Split on sentence boundaries
    sentences = re.split(r"(?<=[.!?])\s+(?=[A-Z])", protected)
    
    # Restore abbreviations
    sentences = [s.replace("<DOT>", ".").strip() for s in sentences]
    
    # Filter empty sentences
    sentences = [s for s in sentences if len(s.split()) >= 3]
    
    return sentences


def extract_keywords(text: str, top_k: int = 20) -> List[str]:
    """
    Extract keywords using TF-based scoring (simple, no external deps).
    
    Args:
        text: Input text.
        top_k: Number of top keywords to return.
        
    Returns:
        List of keywords sorted by frequency.
    """
    # Common stopwords
    stopwords = {
        "the", "a", "an", "and", "or", "but", "in", "on", "at", "to",
        "for", "of", "with", "by", "from", "is", "are", "was", "were",
        "be", "been", "being", "have", "has", "had", "do", "does", "did",
        "will", "would", "could", "should", "may", "might", "shall",
        "can", "this", "that", "these", "those", "it", "its", "i", "we",
        "you", "he", "she", "they", "me", "him", "her", "us", "them",
        "my", "your", "his", "our", "their", "what", "which", "who",
        "whom", "when", "where", "why", "how", "all", "each", "every",
        "both", "few", "more", "most", "other", "some", "such", "no",
        "not", "only", "same", "so", "than", "too", "very", "just",
        "also", "as", "if", "then", "about", "up", "out", "into",
    }
    
    # Tokenize and filter
    words = re.findall(r"\b[a-zA-Z]{3,}\b", text.lower())
    words = [w for w in words if w not in stopwords]
    
    # Count frequencies
    freq = {}
    for w in words:
        freq[w] = freq.get(w, 0) + 1
    
    # Sort by frequency and return top-k
    sorted_words = sorted(freq.items(), key=lambda x: x[1], reverse=True)
    return [word for word, _ in sorted_words[:top_k]]
