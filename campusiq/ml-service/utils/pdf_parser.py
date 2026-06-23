"""
PDF Text Extraction Utilities
==============================
Provides text extraction from PDF files using both PyPDF2 and pdfplumber.
Falls back between methods for maximum compatibility.
"""

import io
import logging
from typing import Optional

logger = logging.getLogger("campusiq-ml.pdf")


def extract_text_from_pdf(file_bytes: bytes) -> str:
    """
    Extract text from PDF using PyPDF2.
    
    Args:
        file_bytes: Raw PDF file content as bytes.
        
    Returns:
        Extracted text as a single string.
    """
    try:
        from PyPDF2 import PdfReader
        
        reader = PdfReader(io.BytesIO(file_bytes))
        text_parts = []
        
        for page_num, page in enumerate(reader.pages):
            try:
                page_text = page.extract_text()
                if page_text:
                    text_parts.append(page_text.strip())
            except Exception as e:
                logger.warning(f"Failed to extract page {page_num}: {e}")
                continue
        
        full_text = "\n\n".join(text_parts)
        
        if not full_text.strip():
            logger.info("PyPDF2 extraction empty, falling back to pdfplumber")
            return extract_text_pdfplumber(file_bytes)
        
        return full_text
        
    except Exception as e:
        logger.error(f"PyPDF2 extraction failed: {e}")
        return extract_text_pdfplumber(file_bytes)


def extract_text_pdfplumber(file_bytes: bytes) -> str:
    """
    Extract text from PDF using pdfplumber (better for complex layouts).
    
    Args:
        file_bytes: Raw PDF file content as bytes.
        
    Returns:
        Extracted text as a single string.
    """
    try:
        import pdfplumber
        
        text_parts = []
        
        with pdfplumber.open(io.BytesIO(file_bytes)) as pdf:
            for page_num, page in enumerate(pdf.pages):
                try:
                    page_text = page.extract_text()
                    if page_text:
                        text_parts.append(page_text.strip())
                    
                    # Also try to extract tables
                    tables = page.extract_tables()
                    for table in tables:
                        for row in table:
                            if row:
                                row_text = " | ".join(
                                    str(cell) for cell in row if cell
                                )
                                if row_text.strip():
                                    text_parts.append(row_text)
                                    
                except Exception as e:
                    logger.warning(f"pdfplumber failed on page {page_num}: {e}")
                    continue
        
        return "\n\n".join(text_parts)
        
    except Exception as e:
        logger.error(f"pdfplumber extraction failed: {e}")
        return ""


def extract_tables_from_pdf(file_bytes: bytes) -> list:
    """
    Extract structured tables from PDF.
    
    Args:
        file_bytes: Raw PDF file content as bytes.
        
    Returns:
        List of tables, each table is a list of rows (list of strings).
    """
    try:
        import pdfplumber
        
        all_tables = []
        
        with pdfplumber.open(io.BytesIO(file_bytes)) as pdf:
            for page in pdf.pages:
                tables = page.extract_tables()
                for table in tables:
                    cleaned_table = []
                    for row in table:
                        if row:
                            cleaned_row = [
                                str(cell).strip() if cell else ""
                                for cell in row
                            ]
                            cleaned_table.append(cleaned_row)
                    if cleaned_table:
                        all_tables.append(cleaned_table)
        
        return all_tables
        
    except Exception as e:
        logger.error(f"Table extraction failed: {e}")
        return []
