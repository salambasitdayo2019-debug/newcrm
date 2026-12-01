ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_packages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_forms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_form_packages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS staff_products_read ON public.products;
CREATE POLICY staff_products_read
  ON public.products FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = (SELECT auth.uid()) AND is_active AND role IN ('admin', 'staff')
    )
  );

DROP POLICY IF EXISTS admin_products_insert ON public.products;
DROP POLICY IF EXISTS admin_products_insert_guard ON public.products;
CREATE POLICY admin_products_insert
  ON public.products FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = (SELECT auth.uid()) AND is_active AND role = 'admin'
    )
  );
CREATE POLICY admin_products_insert_guard
  ON public.products AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = (SELECT auth.uid()) AND is_active AND role = 'admin'
    )
  );

DROP POLICY IF EXISTS admin_products_update ON public.products;
DROP POLICY IF EXISTS admin_products_update_guard ON public.products;
CREATE POLICY admin_products_update
  ON public.products FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = (SELECT auth.uid()) AND is_active AND role = 'admin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = (SELECT auth.uid()) AND is_active AND role = 'admin'
    )
  );
CREATE POLICY admin_products_update_guard
  ON public.products AS RESTRICTIVE FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = (SELECT auth.uid()) AND is_active AND role = 'admin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = (SELECT auth.uid()) AND is_active AND role = 'admin'
    )
  );

DROP POLICY IF EXISTS admin_products_delete ON public.products;
DROP POLICY IF EXISTS admin_products_delete_guard ON public.products;
CREATE POLICY admin_products_delete
  ON public.products FOR DELETE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = (SELECT auth.uid()) AND is_active AND role = 'admin'
    )
  );
CREATE POLICY admin_products_delete_guard
  ON public.products AS RESTRICTIVE FOR DELETE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = (SELECT auth.uid()) AND is_active AND role = 'admin'
    )
  );

DROP POLICY IF EXISTS staff_product_packages_read ON public.product_packages;
CREATE POLICY staff_product_packages_read
  ON public.product_packages FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = (SELECT auth.uid()) AND is_active AND role IN ('admin', 'staff')
    )
  );

DROP POLICY IF EXISTS admin_product_packages_insert ON public.product_packages;
DROP POLICY IF EXISTS admin_product_packages_insert_guard ON public.product_packages;
CREATE POLICY admin_product_packages_insert
  ON public.product_packages FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = (SELECT auth.uid()) AND is_active AND role = 'admin'
    )
  );
CREATE POLICY admin_product_packages_insert_guard
  ON public.product_packages AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = (SELECT auth.uid()) AND is_active AND role = 'admin'
    )
  );

DROP POLICY IF EXISTS admin_product_packages_update ON public.product_packages;
DROP POLICY IF EXISTS admin_product_packages_update_guard ON public.product_packages;
CREATE POLICY admin_product_packages_update
  ON public.product_packages FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = (SELECT auth.uid()) AND is_active AND role = 'admin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = (SELECT auth.uid()) AND is_active AND role = 'admin'
    )
  );
CREATE POLICY admin_product_packages_update_guard
  ON public.product_packages AS RESTRICTIVE FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = (SELECT auth.uid()) AND is_active AND role = 'admin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = (SELECT auth.uid()) AND is_active AND role = 'admin'
    )
  );

DROP POLICY IF EXISTS admin_product_packages_delete ON public.product_packages;
DROP POLICY IF EXISTS admin_product_packages_delete_guard ON public.product_packages;
CREATE POLICY admin_product_packages_delete
  ON public.product_packages FOR DELETE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = (SELECT auth.uid()) AND is_active AND role = 'admin'
    )
  );
CREATE POLICY admin_product_packages_delete_guard
  ON public.product_packages AS RESTRICTIVE FOR DELETE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = (SELECT auth.uid()) AND is_active AND role = 'admin'
    )
  );

DROP POLICY IF EXISTS active_staff_order_forms_access ON public.order_forms;
CREATE POLICY active_staff_order_forms_access
  ON public.order_forms FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = (SELECT auth.uid()) AND is_active AND role IN ('admin', 'staff')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = (SELECT auth.uid()) AND is_active AND role IN ('admin', 'staff')
    )
  );

DROP POLICY IF EXISTS active_staff_order_form_packages_read_delete ON public.order_form_packages;
CREATE POLICY active_staff_order_form_packages_read_delete
  ON public.order_form_packages FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.order_forms f
      JOIN public.profiles p ON p.id = (SELECT auth.uid())
      WHERE f.id = form_id AND p.is_active AND p.role IN ('admin', 'staff')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.order_forms f
      JOIN public.product_packages pp ON pp.product_id = f.product_id
      JOIN public.profiles p ON p.id = (SELECT auth.uid())
      WHERE f.id = form_id AND pp.id = package_id
        AND p.is_active AND p.role IN ('admin', 'staff')
    )
  );