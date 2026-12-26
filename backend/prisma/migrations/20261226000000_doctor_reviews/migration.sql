ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "experience_years" INTEGER DEFAULT 3;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "consultation_fee" INTEGER DEFAULT 50000;

CREATE TABLE IF NOT EXISTS "doctor_reviews" (
    "id" UUID NOT NULL,
    "consultation_id" UUID NOT NULL,
    "doctor_id" UUID NOT NULL,
    "patient_id" UUID NOT NULL,
    "rating" INTEGER NOT NULL,
    "comment" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "doctor_reviews_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "doctor_reviews_consultation_id_key" ON "doctor_reviews"("consultation_id");
CREATE INDEX IF NOT EXISTS "doctor_reviews_doctor_id_idx" ON "doctor_reviews"("doctor_id");

ALTER TABLE "doctor_reviews" ADD CONSTRAINT "doctor_reviews_consultation_id_fkey" FOREIGN KEY ("consultation_id") REFERENCES "consultations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "doctor_reviews" ADD CONSTRAINT "doctor_reviews_doctor_id_fkey" FOREIGN KEY ("doctor_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "doctor_reviews" ADD CONSTRAINT "doctor_reviews_patient_id_fkey" FOREIGN KEY ("patient_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
