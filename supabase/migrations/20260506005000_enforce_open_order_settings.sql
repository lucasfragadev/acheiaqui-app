DROP POLICY IF EXISTS "Clientes autenticados podem criar pedidos" ON orders;

CREATE POLICY "Clientes autenticados podem criar pedidos"
ON orders FOR INSERT
TO authenticated
WITH CHECK (
  (SELECT auth.uid()) IS NOT NULL
  AND customer_id = (SELECT auth.uid())
  AND access_token = (SELECT current_setting('app.order_token', true))
  AND EXISTS (
    SELECT 1
    FROM comercios
    LEFT JOIN business_order_settings
      ON business_order_settings.business_id = comercios.id
    WHERE comercios.id = orders.business_id
      AND comercios.ativo = true
      AND comercios.has_menu = true
      AND COALESCE(business_order_settings.is_open_for_orders, true) = true
  )
);
