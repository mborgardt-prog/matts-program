-- TransducerLab shared catalog foundation
-- PostgreSQL 14+
BEGIN;

CREATE TABLE organizations (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  legal_name TEXT NOT NULL,
  website_url TEXT,
  country_code CHAR(2),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (legal_name)
);

CREATE TABLE brands (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  organization_id BIGINT REFERENCES organizations(id),
  name TEXT NOT NULL,
  website_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (organization_id, name)
);

CREATE TABLE product_families (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  brand_id BIGINT NOT NULL REFERENCES brands(id),
  name TEXT NOT NULL,
  description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (brand_id, name)
);

CREATE TABLE driver_models (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  family_id BIGINT REFERENCES product_families(id),
  brand_id BIGINT NOT NULL REFERENCES brands(id),
  model_name TEXT NOT NULL,
  generation TEXT,
  nominal_diameter_mm NUMERIC(8,3),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (brand_id, model_name, generation)
);

CREATE TABLE driver_configurations (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  model_id BIGINT NOT NULL REFERENCES driver_models(id) ON DELETE CASCADE,
  configuration_code TEXT NOT NULL,
  description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (model_id, configuration_code)
);

CREATE TABLE spec_definitions (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  canonical_unit TEXT NOT NULL,
  quantity_kind TEXT NOT NULL
);

INSERT INTO spec_definitions (code, display_name, canonical_unit, quantity_kind) VALUES
 ('Fs','Resonance frequency','Hz','frequency'),
 ('Re','DC resistance','ohm','resistance'),
 ('Znom','Nominal impedance','ohm','resistance'),
 ('Qms','Mechanical Q','1','dimensionless'),
 ('Qes','Electrical Q','1','dimensionless'),
 ('Qts','Total Q','1','dimensionless'),
 ('Vas','Equivalent compliance volume','L','volume'),
 ('Sd','Effective piston area','cm2','area'),
 ('Mms','Moving mass','g','mass'),
 ('Cms','Mechanical compliance','mm/N','compliance'),
 ('BL','Force factor','T m','force_factor'),
 ('Le','Voice-coil inductance','mH','inductance'),
 ('Xmax','Linear excursion','mm','length'),
 ('Xmech','Maximum mechanical excursion','mm','length'),
 ('Pmax','Power handling','W','power'),
 ('SPL','Sensitivity','dB','level')
ON CONFLICT (code) DO NOTHING;

CREATE TABLE documents (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  title TEXT NOT NULL,
  publisher TEXT,
  canonical_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE document_versions (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  document_id BIGINT NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  version_label TEXT,
  original_filename TEXT,
  source_url TEXT,
  sha256 CHAR(64),
  storage_key TEXT,
  mime_type TEXT NOT NULL DEFAULT 'application/pdf',
  byte_size BIGINT,
  page_count INTEGER,
  retrieved_at TIMESTAMPTZ,
  rights_status TEXT NOT NULL DEFAULT 'unknown'
    CHECK (rights_status IN ('permitted','link_only','permission_required','restricted','unknown')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (sha256)
);

CREATE TABLE document_links (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  document_version_id BIGINT NOT NULL REFERENCES document_versions(id) ON DELETE CASCADE,
  entity_type TEXT NOT NULL CHECK (entity_type IN ('organization','brand','family','model','configuration')),
  entity_id BIGINT NOT NULL,
  link_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (document_version_id, entity_type, entity_id)
);

CREATE TABLE document_pages (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  document_version_id BIGINT NOT NULL REFERENCES document_versions(id) ON DELETE CASCADE,
  page_number INTEGER NOT NULL CHECK (page_number > 0),
  extracted_text TEXT,
  extraction_method TEXT,
  ocr_applied BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (document_version_id, page_number)
);

CREATE TABLE spec_claims (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  configuration_id BIGINT NOT NULL REFERENCES driver_configurations(id) ON DELETE CASCADE,
  spec_definition_id BIGINT NOT NULL REFERENCES spec_definitions(id),
  document_version_id BIGINT REFERENCES document_versions(id),
  document_page_number INTEGER,
  source_url TEXT,
  source_type TEXT NOT NULL CHECK (source_type IN ('manufacturer','distributor','measurement','community','user','agent','other')),
  raw_value TEXT NOT NULL,
  raw_unit TEXT,
  normalized_value NUMERIC(18,8),
  normalized_unit TEXT,
  test_conditions JSONB NOT NULL DEFAULT '{}'::jsonb,
  evidence_excerpt TEXT,
  extraction_method TEXT,
  confidence NUMERIC(4,3) CHECK (confidence BETWEEN 0 AND 1),
  review_state TEXT NOT NULL DEFAULT 'pending'
    CHECK (review_state IN ('pending','accepted','rejected','conflict','superseded')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE resolved_specs (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  configuration_id BIGINT NOT NULL REFERENCES driver_configurations(id) ON DELETE CASCADE,
  spec_definition_id BIGINT NOT NULL REFERENCES spec_definitions(id),
  accepted_claim_id BIGINT NOT NULL REFERENCES spec_claims(id),
  value NUMERIC(18,8) NOT NULL,
  unit TEXT NOT NULL,
  reviewed_by TEXT,
  reviewed_at TIMESTAMPTZ,
  UNIQUE (configuration_id, spec_definition_id)
);

CREATE TABLE source_registry (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  domain TEXT NOT NULL UNIQUE,
  source_name TEXT,
  source_class TEXT,
  access_policy TEXT NOT NULL DEFAULT 'manual_review',
  notes TEXT,
  enabled BOOLEAN NOT NULL DEFAULT false
);

CREATE TABLE ingestion_jobs (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  job_type TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'queued'
    CHECK (status IN ('queued','running','succeeded','failed','needs_review','cancelled')),
  input JSONB NOT NULL DEFAULT '{}'::jsonb,
  output JSONB,
  error_text TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  started_at TIMESTAMPTZ,
  finished_at TIMESTAMPTZ
);

CREATE TABLE ingestion_candidates (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  ingestion_job_id BIGINT REFERENCES ingestion_jobs(id),
  candidate_type TEXT NOT NULL,
  candidate_data JSONB NOT NULL,
  evidence JSONB NOT NULL DEFAULT '{}'::jsonb,
  review_state TEXT NOT NULL DEFAULT 'pending'
    CHECK (review_state IN ('pending','approved','rejected','merged')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE agent_runs (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  agent_name TEXT NOT NULL,
  task_id TEXT,
  status TEXT NOT NULL,
  model_name TEXT,
  input_summary JSONB,
  output_summary JSONB,
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  finished_at TIMESTAMPTZ
);

CREATE TABLE audit_events (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  actor_type TEXT NOT NULL,
  actor_id TEXT,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id BIGINT,
  before_data JSONB,
  after_data JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_models_brand_name ON driver_models(brand_id, model_name);
CREATE INDEX idx_configs_model ON driver_configurations(model_id);
CREATE INDEX idx_claims_config_spec ON spec_claims(configuration_id, spec_definition_id);
CREATE INDEX idx_claims_review_state ON spec_claims(review_state);
CREATE INDEX idx_doc_versions_document ON document_versions(document_id);
CREATE INDEX idx_ingestion_jobs_status ON ingestion_jobs(status);
CREATE INDEX idx_candidates_review_state ON ingestion_candidates(review_state);

COMMIT;
