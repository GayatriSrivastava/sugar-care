-- 003: Duplicate-prevention constraints, Medical Documents, and Audit enhancements

-- 1. Prevent duplicate meal completions per patient, meal_plan, and date
CREATE UNIQUE INDEX IF NOT EXISTS idx_unique_meal_log_per_day
  ON public.meal_logs (patient_id, meal_plan_id, ((scheduled_for AT TIME ZONE 'UTC')::date))
  WHERE meal_plan_id IS NOT NULL;

-- 2. Prevent duplicate medicine completions per patient, medicine_schedule, and date
CREATE UNIQUE INDEX IF NOT EXISTS idx_unique_medicine_log_per_day
  ON public.medicine_logs (patient_id, medicine_schedule_id, ((scheduled_for AT TIME ZONE 'UTC')::date))
  WHERE medicine_schedule_id IS NOT NULL;

-- 3. Medical Documents table
CREATE TABLE IF NOT EXISTS public.medical_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  uploaded_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN (
    'Laboratory Reports',
    'Prescriptions',
    'Doctor Visits',
    'Blood Sugar Reports',
    'Blood Pressure Reports',
    'Other Documents'
  )),
  report_date DATE NOT NULL DEFAULT CURRENT_DATE,
  description TEXT,
  file_path TEXT NOT NULL,
  file_type TEXT NOT NULL,
  file_size INTEGER,
  is_archived BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_medical_docs_patient ON public.medical_documents(patient_id, report_date DESC);

ALTER TABLE public.medical_documents ENABLE ROW LEVEL SECURITY;

CREATE POLICY "View authorized medical documents" ON public.medical_documents
  FOR SELECT TO authenticated
  USING (public.is_authorized_family(patient_id, NULL));

CREATE POLICY "Patient manages medical documents" ON public.medical_documents
  FOR ALL TO authenticated
  USING (auth.uid() = patient_id)
  WITH CHECK (auth.uid() = patient_id);

-- 4. Private Storage Bucket for Medical Documents
INSERT INTO storage.buckets (id, name, public)
VALUES ('medical-documents', 'medical-documents', false)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Authenticated users upload own medical docs" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'medical-documents' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "Authorized users read medical docs" ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'medical-documents' AND
    public.is_authorized_family(((storage.foldername(name))[1])::uuid, NULL)
  );

CREATE POLICY "Patients delete own medical docs" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'medical-documents' AND (storage.foldername(name))[1] = auth.uid()::text);
