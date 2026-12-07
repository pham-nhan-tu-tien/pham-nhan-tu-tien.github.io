-- One atomic insert per stable HMAC fingerprint. No raw IP is stored.
CREATE TABLE IF NOT EXISTS coronation_claims (
  campaign TEXT NOT NULL,
  fingerprint TEXT NOT NULL CHECK (length(fingerprint)=64),
  PRIMARY KEY (campaign, fingerprint)
) WITHOUT ROWID;
