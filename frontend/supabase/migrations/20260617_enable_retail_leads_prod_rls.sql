ALTER TABLE retail_leads_prod ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS retail_admin_read ON retail_leads_prod;

CREATE POLICY retail_admin_read
ON retail_leads_prod
FOR SELECT
USING (
  EXISTS (
    SELECT 1
    FROM profiles p
    WHERE p.user_id = auth.uid()
      AND p.tier = 'admin'
  )
);
