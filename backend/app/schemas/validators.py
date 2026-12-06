from marshmallow import Schema, fields, validate, ValidationError as MarshmallowValidationError


class ValidationError(Exception):
    def __init__(self, messages: dict):
        super().__init__("Validation Error")
        self._messages = messages

    def errors(self):
        return self._messages


class _BaseValidator:
    _schema_cls: type[Schema]

    def __init__(self, **kwargs):
        schema = self._schema_cls()
        try:
            validated = schema.load(kwargs)
        except MarshmallowValidationError as err:
            raise ValidationError(err.messages) from err
        for k, v in validated.items():
            setattr(self, k, v)


class _RegisterMarshmallow(Schema):
    email = fields.Email(required=True)
    username = fields.Str(
        required=True,
        validate=[validate.Length(min=3, max=50), validate.Regexp(r"^[a-zA-Z0-9_.-]+$")],
    )
    full_name = fields.Str(required=True, validate=validate.Length(min=2, max=120))
    password = fields.Str(required=True, validate=validate.Length(min=8, max=128))


class RegisterSchema(_BaseValidator):
    _schema_cls = _RegisterMarshmallow


class _LoginMarshmallow(Schema):
    identifier = fields.Str(required=True, validate=validate.Length(min=2, max=255))
    password = fields.Str(required=True, validate=validate.Length(min=1, max=128))


class LoginSchema(_BaseValidator):
    _schema_cls = _LoginMarshmallow


class _ForgotPasswordMarshmallow(Schema):
    email = fields.Email(required=True)


class ForgotPasswordSchema(_BaseValidator):
    _schema_cls = _ForgotPasswordMarshmallow


class _ResetPasswordMarshmallow(Schema):
    token = fields.Str(required=True, validate=validate.Length(min=10, max=128))
    new_password = fields.Str(required=True, validate=validate.Length(min=8, max=128))


class ResetPasswordSchema(_BaseValidator):
    _schema_cls = _ResetPasswordMarshmallow


class _CaseCreateMarshmallow(Schema):
    title = fields.Str(required=True, validate=validate.Length(min=3, max=200))
    description = fields.Str(load_default=None, allow_none=True, validate=validate.Length(max=5000))
    priority = fields.Str(
        load_default="MEDIUM",
        validate=validate.OneOf(["CRITICAL", "HIGH", "MEDIUM", "LOW"]),
    )
    collaboration_enabled = fields.Bool(load_default=True)

    def load(self, data, **kwargs):
        if isinstance(data, dict) and isinstance(data.get("priority"), str):
            data = {**data, "priority": data["priority"].upper()}
        return super().load(data, **kwargs)


class CaseCreateSchema(_BaseValidator):
    _schema_cls = _CaseCreateMarshmallow


class _CaseUpdateMarshmallow(Schema):
    title = fields.Str(load_default=None, allow_none=True, validate=validate.Length(min=3, max=200))
    description = fields.Str(load_default=None, allow_none=True, validate=validate.Length(max=5000))
    status = fields.Str(
        load_default=None,
        allow_none=True,
        validate=validate.OneOf(["OPEN", "IN_PROGRESS", "UNDER_REVIEW", "CLOSED", "ARCHIVED"]),
    )
    priority = fields.Str(
        load_default=None,
        allow_none=True,
        validate=validate.OneOf(["CRITICAL", "HIGH", "MEDIUM", "LOW"]),
    )
    collaboration_enabled = fields.Bool(load_default=None, allow_none=True)
    is_archived = fields.Bool(load_default=None, allow_none=True)

    def load(self, data, **kwargs):
        if isinstance(data, dict):
            data = dict(data)
            if isinstance(data.get("status"), str):
                data["status"] = data["status"].upper()
            if isinstance(data.get("priority"), str):
                data["priority"] = data["priority"].upper()
        return super().load(data, **kwargs)


class CaseUpdateSchema(_BaseValidator):
    _schema_cls = _CaseUpdateMarshmallow


class _AlertReviewMarshmallow(Schema):
    review_status = fields.Str(
        required=True,
        validate=validate.OneOf(["UNREVIEWED", "REVIEWED", "FALSE_POSITIVE", "ESCALATED"]),
    )
    investigation_notes = fields.Str(
        load_default=None, allow_none=True, validate=validate.Length(max=4000)
    )

    def load(self, data, **kwargs):
        if isinstance(data, dict) and isinstance(data.get("review_status"), str):
            data = {**data, "review_status": data["review_status"].upper()}
        return super().load(data, **kwargs)


class AlertReviewSchema(_BaseValidator):
    _schema_cls = _AlertReviewMarshmallow


class _IOCRuleCreateMarshmallow(Schema):
    name = fields.Str(required=True, validate=validate.Length(min=3, max=128))
    rule_type = fields.Str(
        required=True,
        validate=validate.OneOf(
            ["IP_INDICATOR", "FILE_HASH", "EXTENSION_MISMATCH", "FILENAME_PATTERN", "LOG_PATTERN"]
        ),
    )
    pattern = fields.Str(required=True, validate=validate.Length(min=1, max=512))
    severity = fields.Str(
        load_default="MEDIUM",
        validate=validate.OneOf(["CRITICAL", "HIGH", "MEDIUM", "LOW", "INFORMATIONAL"]),
    )
    description = fields.Str(required=True, validate=validate.Length(min=3, max=2000))

    def load(self, data, **kwargs):
        if isinstance(data, dict):
            data = dict(data)
            if isinstance(data.get("rule_type"), str):
                data["rule_type"] = data["rule_type"].upper()
            if isinstance(data.get("severity"), str):
                data["severity"] = data["severity"].upper()
        return super().load(data, **kwargs)


class IOCRuleCreateSchema(_BaseValidator):
    _schema_cls = _IOCRuleCreateMarshmallow
