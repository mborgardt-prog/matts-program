from fastapi import FastAPI, HTTPException, Query

from .config import settings
from .db import connection

app = FastAPI(
    title=settings.api_title,
    version="0.1.0",
    description="Read-only first release of the shared TransducerLab catalog API.",
)


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok", "environment": settings.transducerlab_env}


@app.get("/v1/catalog/search")
def search_catalog(q: str = Query(min_length=2, max_length=120), limit: int = Query(20, ge=1, le=100)):
    """Search exact driver models and their available configurations."""
    sql = """
        SELECT
            m.id AS model_id,
            b.name AS brand,
            pf.name AS family,
            m.model_name,
            m.generation,
            m.nominal_diameter_mm,
            c.id AS configuration_id,
            c.configuration_code
        FROM driver_models m
        JOIN brands b ON b.id = m.brand_id
        LEFT JOIN product_families pf ON pf.id = m.family_id
        LEFT JOIN driver_configurations c ON c.model_id = m.id
        WHERE (b.name ILIKE %(term)s OR m.model_name ILIKE %(term)s
               OR COALESCE(pf.name, '') ILIKE %(term)s)
        ORDER BY b.name, m.model_name, c.configuration_code
        LIMIT %(limit)s
    """
    try:
        with connection() as conn, conn.cursor() as cur:
            cur.execute(sql, {"term": f"%{q}%", "limit": limit})
            rows = cur.fetchall()
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=503, detail="Catalog database is unavailable") from exc
    return {"query": q, "count": len(rows), "results": rows}


@app.get("/v1/configurations/{configuration_id}")
def get_configuration(configuration_id: int):
    """Return one selectable configuration and its accepted, source-linked specs."""
    base_sql = """
        SELECT c.id AS configuration_id, c.configuration_code, c.description,
               m.id AS model_id, m.model_name, m.generation,
               b.name AS brand, pf.name AS family, m.nominal_diameter_mm
        FROM driver_configurations c
        JOIN driver_models m ON m.id = c.model_id
        JOIN brands b ON b.id = m.brand_id
        LEFT JOIN product_families pf ON pf.id = m.family_id
        WHERE c.id = %s
    """
    specs_sql = """
        SELECT sd.code, sd.display_name, rs.value, rs.unit,
               sc.source_type, sc.source_url, sc.document_page_number,
               sc.evidence_excerpt, sc.test_conditions, sc.confidence
        FROM resolved_specs rs
        JOIN spec_definitions sd ON sd.id = rs.spec_definition_id
        JOIN spec_claims sc ON sc.id = rs.accepted_claim_id
        WHERE rs.configuration_id = %s
        ORDER BY sd.code
    """
    try:
        with connection() as conn, conn.cursor() as cur:
            cur.execute(base_sql, (configuration_id,))
            config = cur.fetchone()
            if config is None:
                raise HTTPException(status_code=404, detail="Configuration not found")
            cur.execute(specs_sql, (configuration_id,))
            specs = cur.fetchall()
    except HTTPException:
        raise
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=503, detail="Catalog database is unavailable") from exc
    return {"configuration": config, "specifications": specs}
