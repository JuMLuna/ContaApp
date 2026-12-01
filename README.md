# MiConta — App móvil de finanzas personales

Aplicación móvil (PWA) lista para usar sin dependencias ni instalación compleja.

## Funciones incluidas
- **Control semanal**: consulta cuánto ganaste en la semana, cuánto vas gastando, porcentaje gastado y saldo neto semanal (navegando entre semanas).
- **Efectivo y Tarjeta**: saldo disponible separado en **Efectivo (💵)** y **Tarjeta (💳)**, además de desglose semanal por método de pago.
- **Ingresos por tipo**: Sueldo, Freelance, Ventas, Negocio, Bono/Propina, Reembolso u otros tipos personalizados.
- **Gastos con concepto y categoría**: registra monto, concepto del gasto (con sugerencias rápidas), categoría con ícono/color, método de pago y fecha.
- **Gráfica semanal**: dona interactiva por categoría de gasto.
- **Metas de ahorro**: crea metas con monto objetivo y fecha, realiza abonos desde Efectivo o Tarjeta y sigue el progreso en porcentaje.
- **Respaldo**: exporta e importa tus datos en `.json` o descárgalos en `.csv` para Excel.

## Cómo abrirla en tu celular
1. **Opción más rápida (en tu PC y celular)**:
   - Sube esta carpeta gratis a **Netlify Drop**, **GitHub Pages** o **Cloudflare Pages** para obtener un enlace HTTPS.
   - Abre ese enlace en **Chrome (Android)** o **Safari (iPhone)** y toca **"Agregar a pantalla de inicio"** / **"Instalar aplicación"**. Funcionará como app nativa y sin internet.
2. **En tu computadora ahora mismo**:
   - Ejecuta `.\iniciar-app.ps1` en PowerShell y abre `http://localhost:8080/` en tu navegador (o abre `index.html` directamente).
