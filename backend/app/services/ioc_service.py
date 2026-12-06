import re
import uuid
from app.extensions import db
from app.models.evidence import Evidence
from app.models.ioc import IOCRule, Alert
from app.models.log import TimelineEvent


def _create_alert(
    case_id: int,
    rule: IOCRule,
    explanation: str,
    evidence_id: int | None = None,
) -> Alert:
    alert = Alert(
        alert_uid=f"ALT-{uuid.uuid4().hex[:8].upper()}",
        case_id=case_id,
        evidence_id=evidence_id,
        rule_id=rule.id,
        detection_rule=rule.name,
        explanation=(
            f"{explanation} [Note: This alert is an automated investigative lead, "
            f"not definitive proof of malicious activity.]"
        ),
        severity=rule.severity,
        review_status="UNREVIEWED",
    )
    db.session.add(alert)
    return alert


def evaluate_evidence_iocs(evidence: Evidence) -> list[Alert]:
    """Evaluate an analyzed evidence record against active IOC rules."""
    active_rules = IOCRule.query.filter_by(is_active=True).all()
    created: list[Alert] = []

    for rule in active_rules:
        if rule.rule_type == "FILE_HASH" and evidence.sha256_hash:
            if evidence.sha256_hash.lower() == rule.pattern.strip().lower():
                created.append(
                    _create_alert(
                        case_id=evidence.case_id,
                        evidence_id=evidence.id,
                        rule=rule,
                        explanation=(
                            f"Evidence file '{evidence.original_filename}' ({evidence.evidence_uid}) "
                            f"matched known SHA-256 indicator {rule.pattern}."
                        ),
                    )
                )
        elif rule.rule_type == "EXTENSION_MISMATCH" and evidence.extension_mismatch:
            created.append(
                _create_alert(
                    case_id=evidence.case_id,
                    evidence_id=evidence.id,
                    rule=rule,
                    explanation=(
                        f"Evidence file '{evidence.original_filename}' has extension '.{evidence.file_extension}' "
                        f"which does not match detected type '{evidence.detected_file_type}'."
                    ),
                )
            )
        elif rule.rule_type == "FILENAME_PATTERN":
            if re.search(rule.pattern, evidence.original_filename):
                created.append(
                    _create_alert(
                        case_id=evidence.case_id,
                        evidence_id=evidence.id,
                        rule=rule,
                        explanation=(
                            f"Filename '{evidence.original_filename}' matched suspicious filename pattern "
                            f"'{rule.pattern}'."
                        ),
                    )
                )

    if created:
        db.session.commit()
    return created


def evaluate_timeline_events_iocs(
    case_id: int,
    events: list[TimelineEvent],
    evidence_id: int | None = None,
) -> list[Alert]:
    """Evaluate parsed log timeline events against IP and log-pattern IOC rules."""
    if not events:
        return []

    rules = IOCRule.query.filter(
        IOCRule.is_active.is_(True),
        IOCRule.rule_type.in_(["IP_INDICATOR", "LOG_PATTERN"]),
    ).all()

    created: list[Alert] = []
    # Deduplicate per rule per log ingestion batch to avoid flooding identical alerts
    triggered_rule_ids: set[int] = set()

    for ev in events:
        haystack = f"{ev.source} {ev.description} {ev.raw_line or ''}"
        for rule in rules:
            if rule.id in triggered_rule_ids:
                continue
            matched = False
            if rule.rule_type == "IP_INDICATOR":
                matched = rule.pattern in haystack
            elif rule.rule_type == "LOG_PATTERN":
                matched = bool(re.search(rule.pattern, haystack))

            if matched:
                triggered_rule_ids.add(rule.id)
                created.append(
                    _create_alert(
                        case_id=case_id,
                        evidence_id=evidence_id,
                        rule=rule,
                        explanation=(
                            f"Log event at {ev.event_timestamp.isoformat()} from '{ev.source}' "
                            f"matched rule '{rule.name}': {ev.description[:200]}"
                        ),
                    )
                )

    if created:
        db.session.commit()
    return created
