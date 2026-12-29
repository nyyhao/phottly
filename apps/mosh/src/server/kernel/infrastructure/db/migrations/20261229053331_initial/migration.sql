CREATE SCHEMA "kernel";
--> statement-breakpoint
CREATE SCHEMA "accounts";
--> statement-breakpoint
CREATE SCHEMA "billing";
--> statement-breakpoint
CREATE SCHEMA "credits";
--> statement-breakpoint
CREATE SCHEMA "generation";
--> statement-breakpoint
CREATE SCHEMA "identity";
--> statement-breakpoint
CREATE SCHEMA "media";
--> statement-breakpoint
CREATE SCHEMA "moderation";
--> statement-breakpoint
CREATE SCHEMA "notifications";
--> statement-breakpoint
CREATE SCHEMA "personas";
--> statement-breakpoint
CREATE SCHEMA "rewards";
--> statement-breakpoint
CREATE SCHEMA "workflows";
--> statement-breakpoint
CREATE TYPE "accounts"."age_verification_method" AS ENUM('birth_date', 'attestation', 'backfill');--> statement-breakpoint
CREATE TYPE "accounts"."aspect_ratio" AS ENUM('1:1', '3:4', '4:5', '9:16', '16:9');--> statement-breakpoint
CREATE TYPE "accounts"."audience" AS ENUM('unset', 'woman', 'man', 'couple');--> statement-breakpoint
CREATE TYPE "accounts"."consent_decision" AS ENUM('granted', 'revoked');--> statement-breakpoint
CREATE TYPE "accounts"."consent_kind" AS ENUM('terms', 'ai_data_processing');--> statement-breakpoint
CREATE TYPE "accounts"."consent_source" AS ENUM('signup_checkbox', 'legal_consent_route', 'ai_consent_prompt', 'backfill');--> statement-breakpoint
CREATE TYPE "accounts"."deletion_outcome" AS ENUM('pending', 'erased', 'erased_with_retention', 'failed');--> statement-breakpoint
CREATE TYPE "accounts"."retained_category" AS ENUM('moderation_evidence', 'suspension_record', 'ban_evasion_identifiers');--> statement-breakpoint
CREATE TYPE "billing"."allowance" AS ENUM('maison_regen');--> statement-breakpoint
CREATE TYPE "billing"."billing_cycle" AS ENUM('weekly', 'monthly', 'yearly');--> statement-breakpoint
CREATE TYPE "billing"."dispute_priority" AS ENUM('low', 'medium', 'high', 'urgent');--> statement-breakpoint
CREATE TYPE "billing"."dispute_status" AS ENUM('open', 'in_review', 'resolved', 'closed');--> statement-breakpoint
CREATE TYPE "billing"."dispute_type" AS ENUM('payment', 'license', 'credits', 'moderation', 'technical');--> statement-breakpoint
CREATE TYPE "billing"."environment" AS ENUM('production', 'sandbox');--> statement-breakpoint
CREATE TYPE "billing"."provider" AS ENUM('stripe', 'revenuecat', 'manual');--> statement-breakpoint
CREATE TYPE "billing"."purchase_status" AS ENUM('completed', 'refunded', 'partially_refunded');--> statement-breakpoint
CREATE TYPE "billing"."refund_kind" AS ENUM('refund', 'dispute');--> statement-breakpoint
CREATE TYPE "billing"."store" AS ENUM('app_store', 'play_store', 'stripe');--> statement-breakpoint
CREATE TYPE "billing"."subscription_status" AS ENUM('active', 'past_due', 'canceled', 'unpaid', 'trialing', 'paused');--> statement-breakpoint
CREATE TYPE "billing"."webhook_event_status" AS ENUM('processing', 'processed', 'failed');--> statement-breakpoint
CREATE TYPE "credits"."reason" AS ENUM('purchase', 'subscription_grant', 'streak_reward', 'feedback_reward', 'generation_charge', 'generation_refund', 'report_refund', 'billing_clawback', 'admin_adjustment', 'migration_balance_reset');--> statement-breakpoint
CREATE TYPE "credits"."reference_type" AS ENUM('run', 'purchase', 'subscription_period', 'streak_claim', 'feedback_gift', 'refund', 'report');--> statement-breakpoint
CREATE TYPE "generation"."provider" AS ENUM('poyo', 'kie', 'replicate', 'deepseek', 'openai');--> statement-breakpoint
CREATE TYPE "generation"."provider_call_stage" AS ENUM('planning', 'render', 'moderation');--> statement-breakpoint
CREATE TYPE "generation"."provider_call_status" AS ENUM('submitted', 'succeeded', 'failed', 'cancelled');--> statement-breakpoint
CREATE TYPE "generation"."allowance" AS ENUM('maison_regen');--> statement-breakpoint
CREATE TYPE "generation"."failure_code" AS ENUM('provider_error', 'planning_failed', 'moderation_blocked', 'timeout', 'internal', 'cancelled_by_admin');--> statement-breakpoint
CREATE TYPE "generation"."origin" AS ENUM('web', 'mobile', 'mcp', 'cli', 'admin', 'workflow', 'unknown');--> statement-breakpoint
CREATE TYPE "generation"."stage" AS ENUM('planning', 'rendering', 'finalizing');--> statement-breakpoint
CREATE TYPE "generation"."run_status" AS ENUM('queued', 'running', 'completed', 'failed', 'cancelled');--> statement-breakpoint
CREATE TYPE "generation"."surface" AS ENUM('studio', 'inspiration', 'ugc', 'custom', 'create', 'json', 'ultrareal', 'workflow', 'backoffice');--> statement-breakpoint
CREATE TYPE "generation"."slot_status" AS ENUM('pending', 'rendering', 'delivered', 'failed', 'blocked', 'cancelled', 'skipped', 'lost');--> statement-breakpoint
CREATE TYPE "identity"."role" AS ENUM('admin', 'member');--> statement-breakpoint
CREATE TYPE "media"."media_type" AS ENUM('image', 'video', 'json');--> statement-breakpoint
CREATE TYPE "media"."origin" AS ENUM('upload', 'generation');--> statement-breakpoint
CREATE TYPE "media"."purpose" AS ENUM('face', 'reference', 'product', 'inspiration', 'workflow_input', 'output');--> statement-breakpoint
CREATE TYPE "media"."thumbnail_status" AS ENUM('none', 'ready', 'failed');--> statement-breakpoint
CREATE TYPE "moderation"."action" AS ENUM('blocked', 'flagged', 'suspended', 'unsuspended', 'exempted', 'unexempted');--> statement-breakpoint
CREATE TYPE "moderation"."category" AS ENUM('high-risk-term', 'restricted-subject', 'host-policy', 'spam', 'admin_action');--> statement-breakpoint
CREATE TYPE "moderation"."source" AS ENUM('prompt', 'upload', 'output', 'admin');--> statement-breakpoint
CREATE TYPE "moderation"."hold_basis" AS ENUM('legal_claims', 'legal_obligation', 'safety', 'ban_evasion');--> statement-breakpoint
CREATE TYPE "moderation"."identity_kind" AS ENUM('email', 'fingerprint');--> statement-breakpoint
CREATE TYPE "moderation"."removal_reason" AS ENUM('intimate_imagery', 'impersonation', 'minor', 'copyright', 'privacy', 'other');--> statement-breakpoint
CREATE TYPE "moderation"."removal_relationship" AS ENUM('self', 'representative', 'parent_or_guardian', 'rights_holder', 'other');--> statement-breakpoint
CREATE TYPE "moderation"."removal_request_status" AS ENUM('open', 'actioned', 'rejected');--> statement-breakpoint
CREATE TYPE "moderation"."reason" AS ENUM('bad-anatomy', 'nonsense', 'wrong-result', 'artifacts', 'unsafe', 'other');--> statement-breakpoint
CREATE TYPE "moderation"."status" AS ENUM('pending', 'upheld', 'rejected');--> statement-breakpoint
CREATE TYPE "moderation"."severity" AS ENUM('low', 'medium', 'high', 'critical');--> statement-breakpoint
CREATE TYPE "moderation"."suspension_kind" AS ENUM('temporary', 'permanent');--> statement-breakpoint
CREATE TYPE "notifications"."platform" AS ENUM('ios', 'android');--> statement-breakpoint
CREATE TYPE "personas"."angle_slot" AS ENUM('front', 'left', 'right');--> statement-breakpoint
CREATE TYPE "personas"."role" AS ENUM('reference', 'angle');--> statement-breakpoint
CREATE TYPE "personas"."origin" AS ENUM('upload', 'generated');--> statement-breakpoint
CREATE TYPE "rewards"."feedback_source" AS ENUM('web', 'mobile');--> statement-breakpoint
CREATE TYPE "workflows"."workflow_node_status" AS ENUM('waiting', 'running', 'completed', 'failed', 'skipped', 'cancelled');--> statement-breakpoint
CREATE TYPE "workflows"."workflow_run_status" AS ENUM('running', 'completed', 'failed', 'cancelled');--> statement-breakpoint
CREATE TABLE "kernel"."rate_limit_windows" (
	"bucket" text,
	"key" text,
	"window_start" timestamp with time zone,
	"count" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "rate_limit_windows_pkey" PRIMARY KEY("bucket","key","window_start")
);
--> statement-breakpoint
CREATE TABLE "accounts"."age_verifications" (
	"user_id" uuid PRIMARY KEY,
	"birth_date" date,
	"method" "accounts"."age_verification_method" NOT NULL,
	"verified_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "age_verifications_birth_date_sane" CHECK ("birth_date" is null or ("birth_date" > '1900-01-01' and "birth_date" <= current_date))
);
--> statement-breakpoint
CREATE TABLE "accounts"."consents" (
	"id" uuid PRIMARY KEY,
	"user_id" uuid NOT NULL,
	"kind" "accounts"."consent_kind" NOT NULL,
	"decision" "accounts"."consent_decision" NOT NULL,
	"version" text,
	"providers" text[] DEFAULT '{}'::text[] NOT NULL,
	"data_categories" text[] DEFAULT '{}'::text[] NOT NULL,
	"source" "accounts"."consent_source" NOT NULL,
	"decided_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "accounts"."deletion_requests" (
	"id" uuid PRIMARY KEY,
	"subject_user_id" uuid NOT NULL,
	"email_hmac" text NOT NULL,
	"requested_at" timestamp with time zone DEFAULT now() NOT NULL,
	"completed_at" timestamp with time zone,
	"outcome" "accounts"."deletion_outcome" DEFAULT 'pending'::"accounts"."deletion_outcome" NOT NULL,
	"retained_categories" "accounts"."retained_category"[] DEFAULT '{}'::"accounts"."retained_category"[] NOT NULL,
	"evidence_id" uuid,
	"notes" text
);
--> statement-breakpoint
CREATE TABLE "accounts"."preferences" (
	"user_id" uuid PRIMARY KEY,
	"email_generation_complete" boolean DEFAULT true NOT NULL,
	"product_updates" boolean DEFAULT false NOT NULL,
	"save_uploaded_selfies" boolean DEFAULT true NOT NULL,
	"default_aspect_ratio" "accounts"."aspect_ratio" DEFAULT '3:4'::"accounts"."aspect_ratio" NOT NULL,
	"haptics" boolean DEFAULT true NOT NULL,
	"reduce_motion" boolean DEFAULT false NOT NULL,
	"hide_failed_generations" boolean DEFAULT false NOT NULL,
	"studio_tour_seen_at" timestamp with time zone,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "accounts"."profiles" (
	"user_id" uuid PRIMARY KEY,
	"audience" "accounts"."audience" DEFAULT 'unset'::"accounts"."audience" NOT NULL,
	"audience_set_at" timestamp with time zone,
	"onboarded_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "accounts"."teaser_claims" (
	"user_id" uuid PRIMARY KEY,
	"claimed_at" timestamp with time zone DEFAULT now() NOT NULL,
	"run_id" uuid
);
--> statement-breakpoint
CREATE TABLE "billing"."allowance_usage" (
	"user_id" uuid,
	"allowance" "billing"."allowance",
	"period_start" date,
	"used" integer DEFAULT 0 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "allowance_usage_pkey" PRIMARY KEY("user_id","allowance","period_start"),
	CONSTRAINT "allowance_usage_used_non_negative" CHECK ("used" >= 0)
);
--> statement-breakpoint
CREATE TABLE "billing"."disputes" (
	"id" uuid PRIMARY KEY,
	"user_id" uuid,
	"type" "billing"."dispute_type" NOT NULL,
	"status" "billing"."dispute_status" DEFAULT 'open'::"billing"."dispute_status" NOT NULL,
	"priority" "billing"."dispute_priority" DEFAULT 'medium'::"billing"."dispute_priority" NOT NULL,
	"subject" text NOT NULL,
	"description" text NOT NULL,
	"resolution" text,
	"admin_notes" text,
	"metadata" jsonb,
	"resolved_by" uuid,
	"resolved_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "billing"."purchases" (
	"id" uuid PRIMARY KEY,
	"user_id" uuid NOT NULL,
	"provider" "billing"."provider" NOT NULL,
	"provider_payment_id" text NOT NULL,
	"pack_id" text NOT NULL,
	"credits" integer NOT NULL,
	"amount_minor" bigint NOT NULL,
	"currency" char(3) NOT NULL,
	"tax_included" boolean,
	"status" "billing"."purchase_status" NOT NULL,
	"purchased_at" timestamp with time zone DEFAULT now() NOT NULL,
	"grant_entry_id" uuid NOT NULL
);
--> statement-breakpoint
CREATE TABLE "billing"."refunds" (
	"id" uuid PRIMARY KEY,
	"user_id" uuid NOT NULL,
	"provider" "billing"."provider" NOT NULL,
	"provider_refund_id" text NOT NULL,
	"kind" "billing"."refund_kind" NOT NULL,
	"purchase_id" uuid,
	"subscription_id" uuid,
	"amount_minor" bigint,
	"currency" char(3),
	"credits_requested" integer NOT NULL,
	"credits_clawed_back" integer NOT NULL,
	"clawback_entry_id" uuid,
	"reason" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "billing"."subscriptions" (
	"id" uuid PRIMARY KEY,
	"user_id" uuid NOT NULL,
	"provider" "billing"."provider" NOT NULL,
	"provider_subscription_id" text,
	"provider_customer_id" text,
	"provider_product_id" text,
	"granted_by" uuid,
	"store" "billing"."store",
	"plan_tier" text NOT NULL,
	"billing_cycle" "billing"."billing_cycle" NOT NULL,
	"monthly_credits" integer NOT NULL,
	"status" "billing"."subscription_status" NOT NULL,
	"current_period_start" timestamp with time zone NOT NULL,
	"current_period_end" timestamp with time zone NOT NULL,
	"cancel_at_period_end" boolean DEFAULT false NOT NULL,
	"canceled_at" timestamp with time zone,
	"environment" "billing"."environment" NOT NULL,
	"original_transaction_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "subscriptions_plan_tier_known" CHECK ("plan_tier" in ('studio', 'atelier', 'maison')),
	CONSTRAINT "subscriptions_provider_subscription_id_required" CHECK ("provider_subscription_id" is not null or "provider" = 'manual')
);
--> statement-breakpoint
CREATE TABLE "billing"."webhook_events" (
	"provider" "billing"."provider",
	"event_id" text,
	"event_type" text NOT NULL,
	"livemode" boolean,
	"status" "billing"."webhook_event_status" NOT NULL,
	"received_at" timestamp with time zone DEFAULT now() NOT NULL,
	"processing_started_at" timestamp with time zone,
	"processed_at" timestamp with time zone,
	"failed_at" timestamp with time zone,
	"error" text,
	"payload" jsonb,
	CONSTRAINT "webhook_events_pkey" PRIMARY KEY("provider","event_id")
);
--> statement-breakpoint
CREATE TABLE "credits"."balances" (
	"user_id" uuid PRIMARY KEY,
	"balance" integer DEFAULT 0 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "balances_non_negative" CHECK ("balance" >= 0)
);
--> statement-breakpoint
CREATE TABLE "credits"."ledger_entries" (
	"id" uuid PRIMARY KEY,
	"user_id" uuid NOT NULL,
	"delta" integer NOT NULL,
	"balance_after" integer NOT NULL,
	"reason" "credits"."reason" NOT NULL,
	"reference_type" "credits"."reference_type",
	"reference_id" text,
	"idempotency_key" text NOT NULL UNIQUE,
	"note" text,
	"actor_user_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "ledger_entries_delta_non_zero" CHECK ("delta" <> 0),
	CONSTRAINT "ledger_entries_reference_complete" CHECK (("reference_type" is null) = ("reference_id" is null))
);
--> statement-breakpoint
CREATE TABLE "generation"."mode_settings" (
	"mode" text PRIMARY KEY,
	"availability" text NOT NULL,
	"updated_by" uuid,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "mode_settings_availability_known" CHECK ("availability" in ('active', 'admin_only', 'disabled'))
);
--> statement-breakpoint
CREATE TABLE "generation"."provider_calls" (
	"id" uuid PRIMARY KEY,
	"run_id" uuid NOT NULL,
	"slot_index" integer,
	"stage" "generation"."provider_call_stage" NOT NULL,
	"provider" "generation"."provider" NOT NULL,
	"model" text NOT NULL,
	"attempt" integer NOT NULL,
	"is_fallback" boolean DEFAULT false NOT NULL,
	"provider_task_id" text,
	"status" "generation"."provider_call_status" NOT NULL,
	"error_code" text,
	"error_detail" text,
	"request" jsonb,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"finished_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "generation"."provider_settings" (
	"provider" "generation"."provider" PRIMARY KEY,
	"enabled" boolean NOT NULL,
	"priority" integer NOT NULL,
	"updated_by" uuid,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "generation"."run_slots" (
	"run_id" uuid,
	"index" integer,
	"status" "generation"."slot_status" NOT NULL,
	"title" text,
	"plan" jsonb,
	"asset_id" uuid,
	"caption_text" text,
	"caption_x" real,
	"caption_y" real,
	"failure_code" "generation"."failure_code",
	"started_at" timestamp with time zone,
	"finished_at" timestamp with time zone,
	CONSTRAINT "run_slots_pkey" PRIMARY KEY("run_id","index")
);
--> statement-breakpoint
CREATE TABLE "generation"."runs" (
	"id" uuid PRIMARY KEY,
	"user_id" uuid NOT NULL,
	"mode" text NOT NULL,
	"mode_version" integer NOT NULL,
	"surface" "generation"."surface" NOT NULL,
	"subject_persona_id" uuid,
	"origin" "generation"."origin" NOT NULL,
	"client_request_id" text,
	"input" jsonb NOT NULL,
	"render_model" text,
	"status" "generation"."run_status" NOT NULL,
	"stage" "generation"."stage",
	"requested_outputs" integer NOT NULL,
	"delivered_outputs" integer DEFAULT 0 NOT NULL,
	"charged_credits" integer NOT NULL,
	"planning_fee_credits" integer NOT NULL,
	"per_output_credits" integer NOT NULL,
	"charge_entry_id" uuid,
	"refund_entry_id" uuid,
	"refunded_credits" integer DEFAULT 0 NOT NULL,
	"allowance" "generation"."allowance",
	"is_teaser" boolean DEFAULT false NOT NULL,
	"parent_run_id" uuid,
	"parent_slot_index" integer,
	"workflow_run_id" uuid,
	"workflow_node_id" text,
	"failure_code" "generation"."failure_code",
	"failure_message" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"started_at" timestamp with time zone,
	"finished_at" timestamp with time zone,
	"cancelled_at" timestamp with time zone,
	"deleted_at" timestamp with time zone,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "runs_user_client_request_key" UNIQUE("user_id","client_request_id"),
	CONSTRAINT "runs_mode_known" CHECK ("mode" in ('create_image', 'create_video', 'custom_scene', 'edit', 'image_to_json', 'inspiration', 'posts', 'selfies', 'slideshow_deck', 'ugc_reaction', 'ultrareal_remix', 'ultrareal_selfies', 'video', 'ultrareal_selfies_legacy', 'legacy_hook', 'legacy_ultrareal_candids', 'legacy_ultrareal_posed', 'legacy_social_magic', 'legacy_image_generation', 'viral', 'ultrareal_fits', 'ultrareal_slideshow')),
	CONSTRAINT "runs_render_model_known" CHECK ("render_model" in ('nano-banana-2', 'nano-banana-2-lite', 'nano-banana-pro', 'gpt-image-2', 'seedream-5-pro', 'gpt-image-2-5-flare', 'gpt-image-2-5-sunburst', 'kling-3-0-video', 'seedance-2', 'seedance-2-fast', 'seedance-2-5', 'grok-imagine-1-5', 'z-image'))
);
--> statement-breakpoint
CREATE TABLE "generation"."slideshow_decks" (
	"id" uuid PRIMARY KEY,
	"user_id" uuid NOT NULL,
	"run_id" uuid,
	"persona_id" uuid,
	"niche" text NOT NULL,
	"lane" text NOT NULL,
	"deck" jsonb NOT NULL,
	"seed" jsonb,
	"slide_overrides" jsonb DEFAULT '{}' NOT NULL,
	"burned_asset_ids" uuid[],
	"estimated_credits" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "identity"."disposable_email_domains" (
	"domain_hash" text PRIMARY KEY
);
--> statement-breakpoint
CREATE TABLE "identity"."oauth_authorization_codes" (
	"code" text PRIMARY KEY,
	"client_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"redirect_uri" text NOT NULL,
	"code_challenge" text NOT NULL,
	"scope" text DEFAULT 'phottly' NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"used_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "identity"."oauth_clients" (
	"client_id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"client_name" text NOT NULL,
	"redirect_uris" text[] NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "identity"."oauth_grants" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"user_id" uuid NOT NULL,
	"client_id" uuid,
	"refresh_token_hash" text NOT NULL UNIQUE,
	"scope" text DEFAULT 'phottly' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_used_at" timestamp with time zone,
	"revoked_at" timestamp with time zone,
	"revoked_reason" text
);
--> statement-breakpoint
CREATE TABLE "identity"."signup_policy" (
	"id" boolean PRIMARY KEY DEFAULT true,
	"email_signup_enabled" boolean DEFAULT false NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "signup_policy_singleton" CHECK ("id")
);
--> statement-breakpoint
CREATE TABLE "identity"."user_roles" (
	"user_id" uuid PRIMARY KEY,
	"role" "identity"."role" NOT NULL,
	"granted_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "media"."assets" (
	"id" uuid PRIMARY KEY,
	"user_id" uuid NOT NULL,
	"media_type" "media"."media_type" NOT NULL,
	"origin" "media"."origin" NOT NULL,
	"purpose" "media"."purpose" NOT NULL,
	"source_run_id" uuid,
	"source_slot_index" integer,
	"derived_from_asset_id" uuid,
	"object_key" text NOT NULL UNIQUE,
	"content_type" text NOT NULL,
	"size_bytes" bigint,
	"width" integer,
	"height" integer,
	"duration_ms" integer,
	"name" text,
	"original_file_name" text,
	"thumbnail_status" "media"."thumbnail_status" DEFAULT 'none'::"media"."thumbnail_status" NOT NULL,
	"expires_at" timestamp with time zone,
	"archived_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "assets_source_slot_requires_run" CHECK ("source_slot_index" is null or "source_run_id" is not null)
);
--> statement-breakpoint
CREATE TABLE "moderation"."blocked_identities" (
	"id" uuid PRIMARY KEY,
	"kind" "moderation"."identity_kind" NOT NULL,
	"identity_hmac" text NOT NULL,
	"reason" text NOT NULL,
	"severity" "moderation"."severity" NOT NULL,
	"permanent" boolean DEFAULT false NOT NULL,
	"expires_at" timestamp with time zone,
	"origin_user_id" uuid,
	"evidence_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"lifted_at" timestamp with time zone,
	"lifted_by" uuid,
	CONSTRAINT "blocked_identities_kind_identity_hmac_key" UNIQUE("kind","identity_hmac"),
	CONSTRAINT "blocked_identities_expiry" CHECK ("permanent" or "expires_at" is not null)
);
--> statement-breakpoint
CREATE TABLE "moderation"."events" (
	"id" uuid PRIMARY KEY,
	"subject_user_id" uuid,
	"source" "moderation"."source" NOT NULL,
	"category" "moderation"."category" NOT NULL,
	"severity" "moderation"."severity" NOT NULL,
	"action" "moderation"."action" NOT NULL,
	"reason" text NOT NULL,
	"matched_terms" text[],
	"prompt_excerpt" text,
	"run_id" uuid,
	"detail" jsonb,
	"notified_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "moderation"."evidence" (
	"id" uuid PRIMARY KEY,
	"subject_user_id" uuid NOT NULL,
	"email_hmac" text NOT NULL,
	"email" text,
	"severity" text NOT NULL,
	"reason" text NOT NULL,
	"category" text NOT NULL,
	"prompt_excerpt" text,
	"matched_terms" text[],
	"evidence" jsonb DEFAULT '{}' NOT NULL,
	"hold_basis" "moderation"."hold_basis" NOT NULL,
	"hold_expires_at" timestamp with time zone DEFAULT (now() + interval '365 days') NOT NULL,
	"review_due_at" timestamp with time zone DEFAULT (now() + interval '90 days') NOT NULL,
	"released_at" timestamp with time zone,
	"released_by" uuid,
	"release_note" text,
	"captured_at" timestamp with time zone DEFAULT now() NOT NULL,
	"captured_reason" text DEFAULT 'account_deletion' NOT NULL,
	CONSTRAINT "evidence_hold_window" CHECK ("hold_expires_at" > "captured_at" and "review_due_at" <= "hold_expires_at")
);
--> statement-breakpoint
CREATE TABLE "moderation"."removal_requests" (
	"id" uuid PRIMARY KEY,
	"reason" "moderation"."removal_reason" NOT NULL,
	"relationship" "moderation"."removal_relationship" NOT NULL,
	"requester_name" text NOT NULL,
	"requester_email" text NOT NULL,
	"content_locations" text[] DEFAULT '{}'::text[] NOT NULL,
	"description" text NOT NULL,
	"account_hint" text,
	"signature" text NOT NULL,
	"status" "moderation"."removal_request_status" DEFAULT 'open'::"moderation"."removal_request_status" NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "moderation"."reports" (
	"id" uuid PRIMARY KEY,
	"reporter_user_id" uuid NOT NULL,
	"run_id" uuid,
	"slot_index" integer,
	"asset_id" uuid,
	"reason" "moderation"."reason" NOT NULL,
	"details" text NOT NULL,
	"status" "moderation"."status" DEFAULT 'pending'::"moderation"."status" NOT NULL,
	"refund_credits" integer,
	"refund_entry_id" uuid,
	"resolution_note" text,
	"resolved_by" uuid,
	"resolved_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "moderation"."suspensions" (
	"id" uuid PRIMARY KEY,
	"user_id" uuid NOT NULL,
	"kind" "moderation"."suspension_kind" NOT NULL,
	"reason" text NOT NULL,
	"prompt_excerpt" text,
	"starts_at" timestamp with time zone DEFAULT now() NOT NULL,
	"ends_at" timestamp with time zone,
	"lifted_at" timestamp with time zone,
	"lifted_by" uuid,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "notifications"."push_preferences" (
	"user_id" uuid PRIMARY KEY,
	"run_finished" boolean DEFAULT true NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "notifications"."push_tokens" (
	"id" uuid PRIMARY KEY,
	"user_id" uuid NOT NULL,
	"token" text NOT NULL,
	"platform" "notifications"."platform" NOT NULL,
	"device_name" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_registered_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "push_tokens_user_token_key" UNIQUE("user_id","token")
);
--> statement-breakpoint
CREATE TABLE "personas"."images" (
	"id" uuid PRIMARY KEY,
	"persona_id" uuid NOT NULL,
	"asset_id" uuid NOT NULL,
	"role" "personas"."role" NOT NULL,
	"angle_slot" "personas"."angle_slot",
	"position" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "images_angle_role_match" CHECK (("role" = 'angle') = ("angle_slot" is not null))
);
--> statement-breakpoint
CREATE TABLE "personas"."personas" (
	"id" uuid PRIMARY KEY,
	"user_id" uuid NOT NULL,
	"name" text,
	"anchor_asset_id" uuid NOT NULL,
	"thumbnail_asset_id" uuid,
	"origin" "personas"."origin" NOT NULL,
	"archived_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "rewards"."feedback_gifts" (
	"user_id" uuid PRIMARY KEY,
	"rating" smallint NOT NULL,
	"message" text NOT NULL,
	"improvement" text,
	"credits" integer NOT NULL,
	"plan_tier" text,
	"source" "rewards"."feedback_source" NOT NULL,
	"successful_runs_at_claim" integer,
	"ledger_entry_id" uuid,
	"claimed_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "feedback_gifts_rating_range" CHECK ("rating" between 1 and 5)
);
--> statement-breakpoint
CREATE TABLE "rewards"."streak_claims" (
	"id" uuid PRIMARY KEY,
	"user_id" uuid NOT NULL,
	"claimed_on" date NOT NULL,
	"streak_day" integer NOT NULL,
	"credits" integer NOT NULL,
	"ledger_entry_id" uuid NOT NULL,
	"claimed_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "rewards"."streaks" (
	"user_id" uuid PRIMARY KEY,
	"current_streak" integer DEFAULT 0 NOT NULL,
	"longest_streak" integer DEFAULT 0 NOT NULL,
	"last_claimed_on" date,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "workflows"."workflow_node_runs" (
	"workflow_run_id" uuid,
	"node_id" text,
	"status" "workflows"."workflow_node_status" NOT NULL,
	"generation_run_id" uuid,
	"output_asset_ids" uuid[],
	CONSTRAINT "workflow_node_runs_pkey" PRIMARY KEY("workflow_run_id","node_id")
);
--> statement-breakpoint
CREATE TABLE "workflows"."workflow_runs" (
	"id" uuid PRIMARY KEY,
	"workflow_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"graph_snapshot" jsonb NOT NULL,
	"status" "workflows"."workflow_run_status" NOT NULL,
	"quoted_credits" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"finished_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "workflows"."workflows" (
	"id" uuid PRIMARY KEY,
	"user_id" uuid NOT NULL,
	"name" text NOT NULL,
	"graph" jsonb NOT NULL,
	"layout" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "consents_user_kind_decided_idx" ON "accounts"."consents" ("user_id","kind","decided_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "deletion_requests_subject_idx" ON "accounts"."deletion_requests" ("subject_user_id");--> statement-breakpoint
CREATE INDEX "deletion_requests_outcome_idx" ON "accounts"."deletion_requests" ("outcome","requested_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "disputes_user_created_idx" ON "billing"."disputes" ("user_id","created_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "disputes_status_idx" ON "billing"."disputes" ("status");--> statement-breakpoint
CREATE INDEX "disputes_priority_idx" ON "billing"."disputes" ("priority");--> statement-breakpoint
CREATE UNIQUE INDEX "purchases_provider_payment_id_key" ON "billing"."purchases" ("provider","provider_payment_id");--> statement-breakpoint
CREATE INDEX "purchases_user_id_idx" ON "billing"."purchases" ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "refunds_provider_refund_id_key" ON "billing"."refunds" ("provider","provider_refund_id");--> statement-breakpoint
CREATE INDEX "refunds_user_id_idx" ON "billing"."refunds" ("user_id");--> statement-breakpoint
CREATE INDEX "refunds_purchase_id_idx" ON "billing"."refunds" ("purchase_id");--> statement-breakpoint
CREATE UNIQUE INDEX "subscriptions_provider_subscription_id_key" ON "billing"."subscriptions" ("provider","provider_subscription_id");--> statement-breakpoint
CREATE INDEX "subscriptions_user_status_idx" ON "billing"."subscriptions" ("user_id","status");--> statement-breakpoint
CREATE INDEX "ledger_entries_user_created_idx" ON "credits"."ledger_entries" ("user_id","created_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "ledger_entries_reference_idx" ON "credits"."ledger_entries" ("reference_type","reference_id");--> statement-breakpoint
CREATE INDEX "provider_calls_run_idx" ON "generation"."provider_calls" ("run_id");--> statement-breakpoint
CREATE INDEX "provider_calls_provider_started_idx" ON "generation"."provider_calls" ("provider","started_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "provider_calls_provider_task_idx" ON "generation"."provider_calls" ("provider","provider_task_id");--> statement-breakpoint
CREATE INDEX "runs_user_surface_created_idx" ON "generation"."runs" ("user_id","surface","created_at" DESC NULLS LAST,"id" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "runs_user_subject_created_idx" ON "generation"."runs" ("user_id","subject_persona_id","created_at" DESC NULLS LAST) WHERE "surface" = 'studio';--> statement-breakpoint
CREATE INDEX "runs_status_created_idx" ON "generation"."runs" ("status","created_at") WHERE "status" in ('queued', 'running');--> statement-breakpoint
CREATE INDEX "runs_workflow_run_idx" ON "generation"."runs" ("workflow_run_id");--> statement-breakpoint
CREATE INDEX "runs_parent_run_idx" ON "generation"."runs" ("parent_run_id");--> statement-breakpoint
CREATE INDEX "oauth_authorization_codes_expires_idx" ON "identity"."oauth_authorization_codes" ("expires_at");--> statement-breakpoint
CREATE INDEX "oauth_grants_user_idx" ON "identity"."oauth_grants" ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "assets_source_run_slot_idx" ON "media"."assets" ("source_run_id","source_slot_index") WHERE "source_run_id" is not null;--> statement-breakpoint
CREATE INDEX "assets_user_created_idx" ON "media"."assets" ("user_id","created_at" DESC NULLS LAST,"id" DESC NULLS LAST) WHERE "archived_at" is null;--> statement-breakpoint
CREATE INDEX "assets_expires_idx" ON "media"."assets" ("expires_at") WHERE "archived_at" is null;--> statement-breakpoint
CREATE INDEX "assets_derived_from_idx" ON "media"."assets" ("derived_from_asset_id") WHERE "derived_from_asset_id" is not null;--> statement-breakpoint
CREATE INDEX "blocked_identities_active_lookup_idx" ON "moderation"."blocked_identities" ("kind","identity_hmac") WHERE "lifted_at" is null;--> statement-breakpoint
CREATE INDEX "events_subject_created_idx" ON "moderation"."events" ("subject_user_id","created_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "events_created_idx" ON "moderation"."events" ("created_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "evidence_subject_idx" ON "moderation"."evidence" ("subject_user_id");--> statement-breakpoint
CREATE INDEX "evidence_email_hmac_idx" ON "moderation"."evidence" ("email_hmac");--> statement-breakpoint
CREATE INDEX "evidence_open_hold_idx" ON "moderation"."evidence" ("hold_expires_at") WHERE "released_at" is null;--> statement-breakpoint
CREATE INDEX "evidence_review_due_idx" ON "moderation"."evidence" ("review_due_at") WHERE "released_at" is null;--> statement-breakpoint
CREATE INDEX "removal_requests_status_created_idx" ON "moderation"."removal_requests" ("status","created_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "reports_status_created_idx" ON "moderation"."reports" ("status","created_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "reports_reporter_idx" ON "moderation"."reports" ("reporter_user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "reports_reporter_asset_target_key" ON "moderation"."reports" ("reporter_user_id","asset_id") WHERE "asset_id" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "reports_reporter_run_target_key" ON "moderation"."reports" ("reporter_user_id","run_id",coalesce("slot_index", -1)) WHERE "asset_id" is null;--> statement-breakpoint
CREATE INDEX "suspensions_user_active_idx" ON "moderation"."suspensions" ("user_id","starts_at" DESC NULLS LAST) WHERE "lifted_at" is null;--> statement-breakpoint
CREATE UNIQUE INDEX "images_persona_angle_slot_idx" ON "personas"."images" ("persona_id","angle_slot") WHERE "angle_slot" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "streak_claims_user_claimed_on_key" ON "rewards"."streak_claims" ("user_id","claimed_on");--> statement-breakpoint
ALTER TABLE "accounts"."age_verifications" ADD CONSTRAINT "age_verifications_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "accounts"."consents" ADD CONSTRAINT "consents_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "accounts"."preferences" ADD CONSTRAINT "preferences_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "accounts"."profiles" ADD CONSTRAINT "profiles_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "accounts"."teaser_claims" ADD CONSTRAINT "teaser_claims_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "billing"."allowance_usage" ADD CONSTRAINT "allowance_usage_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "billing"."disputes" ADD CONSTRAINT "disputes_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "billing"."purchases" ADD CONSTRAINT "purchases_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "billing"."refunds" ADD CONSTRAINT "refunds_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "billing"."refunds" ADD CONSTRAINT "refunds_purchase_id_purchases_id_fkey" FOREIGN KEY ("purchase_id") REFERENCES "billing"."purchases"("id");--> statement-breakpoint
ALTER TABLE "billing"."refunds" ADD CONSTRAINT "refunds_subscription_id_subscriptions_id_fkey" FOREIGN KEY ("subscription_id") REFERENCES "billing"."subscriptions"("id");--> statement-breakpoint
ALTER TABLE "billing"."subscriptions" ADD CONSTRAINT "subscriptions_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "credits"."balances" ADD CONSTRAINT "balances_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "credits"."ledger_entries" ADD CONSTRAINT "ledger_entries_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "generation"."provider_calls" ADD CONSTRAINT "provider_calls_run_id_runs_id_fkey" FOREIGN KEY ("run_id") REFERENCES "generation"."runs"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "generation"."run_slots" ADD CONSTRAINT "run_slots_run_id_runs_id_fkey" FOREIGN KEY ("run_id") REFERENCES "generation"."runs"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "generation"."run_slots" ADD CONSTRAINT "run_slots_asset_id_assets_id_fkey" FOREIGN KEY ("asset_id") REFERENCES "media"."assets"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "generation"."runs" ADD CONSTRAINT "runs_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "generation"."runs" ADD CONSTRAINT "runs_subject_persona_id_personas_id_fkey" FOREIGN KEY ("subject_persona_id") REFERENCES "personas"."personas"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "generation"."runs" ADD CONSTRAINT "runs_parent_run_id_runs_id_fkey" FOREIGN KEY ("parent_run_id") REFERENCES "generation"."runs"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "generation"."runs" ADD CONSTRAINT "runs_workflow_run_id_workflow_runs_id_fkey" FOREIGN KEY ("workflow_run_id") REFERENCES "workflows"."workflow_runs"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "generation"."slideshow_decks" ADD CONSTRAINT "slideshow_decks_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "generation"."slideshow_decks" ADD CONSTRAINT "slideshow_decks_run_id_runs_id_fkey" FOREIGN KEY ("run_id") REFERENCES "generation"."runs"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "generation"."slideshow_decks" ADD CONSTRAINT "slideshow_decks_persona_id_personas_id_fkey" FOREIGN KEY ("persona_id") REFERENCES "personas"."personas"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "identity"."oauth_authorization_codes" ADD CONSTRAINT "oauth_authorization_codes_dNKAO9Tc2g7T_fkey" FOREIGN KEY ("client_id") REFERENCES "identity"."oauth_clients"("client_id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "identity"."oauth_authorization_codes" ADD CONSTRAINT "oauth_authorization_codes_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "identity"."oauth_grants" ADD CONSTRAINT "oauth_grants_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "identity"."oauth_grants" ADD CONSTRAINT "oauth_grants_client_id_oauth_clients_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "identity"."oauth_clients"("client_id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "identity"."user_roles" ADD CONSTRAINT "user_roles_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "media"."assets" ADD CONSTRAINT "assets_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "media"."assets" ADD CONSTRAINT "assets_source_run_id_runs_id_fkey" FOREIGN KEY ("source_run_id") REFERENCES "generation"."runs"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "media"."assets" ADD CONSTRAINT "assets_derived_from_asset_id_assets_id_fkey" FOREIGN KEY ("derived_from_asset_id") REFERENCES "media"."assets"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "moderation"."blocked_identities" ADD CONSTRAINT "blocked_identities_evidence_id_evidence_id_fkey" FOREIGN KEY ("evidence_id") REFERENCES "moderation"."evidence"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "moderation"."reports" ADD CONSTRAINT "reports_reporter_user_id_users_id_fkey" FOREIGN KEY ("reporter_user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "moderation"."suspensions" ADD CONSTRAINT "suspensions_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "notifications"."push_preferences" ADD CONSTRAINT "push_preferences_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "notifications"."push_tokens" ADD CONSTRAINT "push_tokens_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "personas"."images" ADD CONSTRAINT "images_persona_id_personas_id_fkey" FOREIGN KEY ("persona_id") REFERENCES "personas"."personas"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "personas"."images" ADD CONSTRAINT "images_asset_id_assets_id_fkey" FOREIGN KEY ("asset_id") REFERENCES "media"."assets"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "personas"."personas" ADD CONSTRAINT "personas_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "personas"."personas" ADD CONSTRAINT "personas_anchor_asset_id_assets_id_fkey" FOREIGN KEY ("anchor_asset_id") REFERENCES "media"."assets"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "personas"."personas" ADD CONSTRAINT "personas_thumbnail_asset_id_assets_id_fkey" FOREIGN KEY ("thumbnail_asset_id") REFERENCES "media"."assets"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "rewards"."feedback_gifts" ADD CONSTRAINT "feedback_gifts_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "rewards"."streak_claims" ADD CONSTRAINT "streak_claims_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "rewards"."streaks" ADD CONSTRAINT "streaks_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "workflows"."workflow_node_runs" ADD CONSTRAINT "workflow_node_runs_workflow_run_id_workflow_runs_id_fkey" FOREIGN KEY ("workflow_run_id") REFERENCES "workflows"."workflow_runs"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "workflows"."workflow_runs" ADD CONSTRAINT "workflow_runs_workflow_id_workflows_id_fkey" FOREIGN KEY ("workflow_id") REFERENCES "workflows"."workflows"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "workflows"."workflow_runs" ADD CONSTRAINT "workflow_runs_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "workflows"."workflows" ADD CONSTRAINT "workflows_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;--> statement-breakpoint
CREATE VIEW "generation"."run_outputs" AS (select "generation"."run_slots"."run_id", "generation"."run_slots"."index" as "slot_index", "generation"."run_slots"."asset_id", "generation"."runs"."user_id", "generation"."runs"."mode", "generation"."runs"."surface", "generation"."runs"."subject_persona_id", "generation"."runs"."created_at" from "generation"."run_slots" inner join "generation"."runs" on "generation"."run_slots"."run_id" = "generation"."runs"."id" where "generation"."run_slots"."status" = 'delivered');--> statement-breakpoint
CREATE VIEW "media"."asset_library" AS (
    select
      "media"."assets"."id" as id,
      "media"."assets"."user_id" as user_id,
      "media"."assets"."media_type" as media_type,
      "media"."assets"."origin" as origin,
      "media"."assets"."purpose" as purpose,
      "media"."assets"."source_run_id" as source_run_id,
      "media"."assets"."source_slot_index" as source_slot_index,
      "media"."assets"."derived_from_asset_id" as derived_from_asset_id,
      "media"."assets"."object_key" as object_key,
      "media"."assets"."content_type" as content_type,
      "media"."assets"."size_bytes" as size_bytes,
      "media"."assets"."width" as width,
      "media"."assets"."height" as height,
      "media"."assets"."duration_ms" as duration_ms,
      "media"."assets"."name" as name,
      "media"."assets"."original_file_name" as original_file_name,
      "media"."assets"."thumbnail_status" as thumbnail_status,
      "media"."assets"."expires_at" as expires_at,
      "media"."assets"."archived_at" as archived_at,
      "media"."assets"."created_at" as created_at,
      "media"."assets"."updated_at" as updated_at,
      run_outputs.mode,
      run_outputs.surface,
      run_outputs.subject_persona_id
    from "media"."assets"
    left join generation.run_outputs on run_outputs.run_id = "media"."assets"."source_run_id"
      and run_outputs.slot_index = "media"."assets"."source_slot_index"
    where "media"."assets"."archived_at" is null
  );
--> statement-breakpoint
CREATE FUNCTION kernel.set_updated_at() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;
--> statement-breakpoint
DO $$
DECLARE
  target record;
BEGIN
  FOR target IN
    SELECT c.table_schema, c.table_name
    FROM information_schema.columns c
    JOIN information_schema.tables t ON t.table_schema = c.table_schema
      AND t.table_name = c.table_name AND t.table_type = 'BASE TABLE'
    WHERE c.column_name = 'updated_at'
      AND c.table_schema IN ('kernel','identity','accounts','billing','credits','rewards','media','personas','generation','workflows','moderation','notifications')
  LOOP
    EXECUTE format('CREATE TRIGGER set_updated_at BEFORE UPDATE ON %I.%I FOR EACH ROW EXECUTE FUNCTION kernel.set_updated_at()', target.table_schema, target.table_name);
  END LOOP;
END $$;
--> statement-breakpoint
CREATE FUNCTION accounts.keep_birth_date() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.birth_date IS NOT NULL AND NEW.birth_date IS DISTINCT FROM OLD.birth_date THEN
    RAISE EXCEPTION 'birth_date is write-once' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER keep_birth_date BEFORE UPDATE ON accounts.age_verifications
FOR EACH ROW EXECUTE FUNCTION accounts.keep_birth_date();
--> statement-breakpoint
CREATE FUNCTION identity.normalize_email(address text) RETURNS text
LANGUAGE plpgsql IMMUTABLE STRICT AS $$
DECLARE
  inbox text := split_part(lower(btrim(address)), '@', 1);
  domain_part text := split_part(lower(btrim(address)), '@', 2);
BEGIN
  IF domain_part IN ('gmail.com','googlemail.com') THEN
    inbox := replace(split_part(inbox, '+', 1), '.', '');
    domain_part := 'gmail.com';
  END IF;
  RETURN nullif(inbox,'') || '@' || nullif(domain_part,'');
END;
$$;
--> statement-breakpoint
INSERT INTO identity.signup_policy (id,email_signup_enabled) VALUES (true,false);
--> statement-breakpoint
CREATE FUNCTION identity.check_signup_allowed() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
DECLARE
  provider text := coalesce(NEW.raw_app_meta_data->>'provider','email');
  domain_part text := split_part(lower(btrim(NEW.email)), '@', 2);
  inbox text := identity.normalize_email(NEW.email);
BEGIN
  IF provider = 'email' AND NOT EXISTS (SELECT 1 FROM identity.signup_policy WHERE id AND email_signup_enabled) THEN
    RAISE EXCEPTION 'signup_blocked_email_disabled' USING ERRCODE = '23514';
  END IF;
  IF domain_part <> '' AND EXISTS (
    SELECT 1 FROM identity.disposable_email_domains
    WHERE domain_hash = encode(sha256(convert_to(domain_part, 'UTF8')), 'hex')
  ) THEN
    RAISE EXCEPTION 'signup_blocked_disposable_email' USING ERRCODE = '23514';
  END IF;
  IF provider = 'email' AND inbox IS NOT NULL THEN
    PERFORM pg_advisory_xact_lock(hashtextextended(inbox,0));
    IF EXISTS (
      SELECT 1 FROM auth.users u WHERE u.id <> NEW.id AND u.email IS NOT NULL
      AND coalesce(u.raw_app_meta_data->>'provider','email')='email'
      AND identity.normalize_email(u.email)=inbox
    ) THEN
      RAISE EXCEPTION 'signup_blocked_duplicate_inbox' USING ERRCODE = '23514';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION identity.check_signup_allowed() FROM PUBLIC;
--> statement-breakpoint
CREATE TRIGGER check_signup_allowed BEFORE INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION identity.check_signup_allowed();
