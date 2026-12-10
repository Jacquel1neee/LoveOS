-- Local development only. Never apply this seed to a hosted database.
update private.ai_development_settings set local_inference_enabled = true where singleton;
