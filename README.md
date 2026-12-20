# MercadoDeluxe v3 (TypeScript + Tailwind + PWA + Android & iOS)

App **local-first** de lista de compras bimonetaria diseñada para Venezuela, construida con **Vite + React 19 + TypeScript estricto + Tailwind CSS v4 + PWA (Workbox) + Capacitor 9**.

## Funciones incluidas
- **Multi-tasa venezolana**: BCV Dólar (`$`), BCV Euro (`€`) sincronizados automáticamente con caché offline + **Tasa Personalizada** editable.
- **Carrito bimonetario inteligente**: precios en `$` o `Bs`, stepper de cantidades (soporta decimales/peso), tachado "en carrito", IVA 16% individual o global y autocompletado de productos típicos de Venezuela.
- **Presupuesto del mercado**: alerta visual (verde/amarillo/rojo) con saldo restante en ambas monedas.
- **Lista de Pendientes**: anota en casa y pasa al carrito con precio en un toque.
- **Calculadora segura + Conversor en vivo + Vuelto en caja**: parser aritmético determinístico (sin `eval`/`Function`), conversor sincronizado a la tasa activa y calculadora de vuelto en `$`/`Bs`.
- **Recibo PNG y texto para WhatsApp**: exportación nítida offline (`html-to-image`), compartir nativo en Android/iOS y descarga/Web Share en PWA.
- **Historial permanente e ilimitado + respaldo local**: guardado sin límite en `IndexedDB` con copia espejo automática en `Documentos/MercadoDeluxe/historial-respaldo.json` en Android/iOS, vista detallada de productos por fecha, resumen mensual de gastos, búsqueda por producto y exportar/importar copia de seguridad `.json`.
- **Monetización lista**:
  - **Gratis con anuncios**: `@capacitor-community/admob` (Banner adaptativo inferior + Intersticial con cooldown de 5 min tras exportar recibo).
  - **Versión Deluxe ($0,99 pago único)**: `@revenuecat/purchases-capacitor` (Google Play Billing + Apple StoreKit 2), botón obligatorio **"Restaurar compras"**, elimina anuncios + marca de agua y desbloquea temas **AMOLED** y **Esmeralda VE**.

---

## Comandos rápidos

```bash
# Desarrollo local (PWA / Web)
npm run dev

# Verificación de tipos TypeScript
npm run typecheck

# Pruebas unitarias (cálculos financieros, IVA, parser matemático, recibos)
npm run test

# Compilación de producción (dist/ + Service Worker PWA)
npm run build

# Sincronizar con Android e iOS (Capacitor 9)
npm run cap:sync
```

---

## Configuración para publicar en Google Play y App Store

### 1. Variables de entorno (`.env.local`)
Copia `.env.example` a `.env.local` y rellena tus credenciales reales antes del build de producción:
- `VITE_ADMOB_TESTING=false` (en producción)
- `VITE_ADMOB_ANDROID_BANNER_ID` / `VITE_ADMOB_ANDROID_INTERSTITIAL_ID`
- `VITE_ADMOB_IOS_BANNER_ID` / `VITE_ADMOB_IOS_INTERSTITIAL_ID`
- `VITE_REVENUECAT_ANDROID_KEY` / `VITE_REVENUECAT_IOS_KEY`

### 2. Google AdMob App ID nativo
Antes de compilar el release de tiendas, reemplaza el App ID de prueba de Google por tu **AdMob App ID** real (`ca-app-pub-XXXXXXXXXXXXXXXX~YYYYYYYYYY`) en:
- `android/app/src/main/AndroidManifest.xml` (`com.google.android.gms.ads.APPLICATION_ID`)
- `ios/App/App/Info.plist` (`GADApplicationIdentifier`)

### 3. Producto de pago único ($0,99)
1. En **Google Play Console** → *Productos integrados en la app*: crea el producto único `mercadodeluxe_remove_ads_099` a **$0.99 USD**.
2. En **App Store Connect** → *Compras dentro de la app (No consumible)*: crea el mismo ID `mercadodeluxe_remove_ads_099` en Tier **$0.99**.
3. En **RevenueCat** (plan gratis hasta $2.500/mes): vincula ambas tiendas, crea el Entitlement `deluxe` y el Offering por defecto con el paquete Lifetime apuntando a ese producto.

### 4. Compilar Android e iOS
- **Android**: ejecuta `npm run cap:sync` y luego `npm run cap:open:android` para generar el `.aab` firmado desde Android Studio.
- **iOS (desde Windows)**: puedes usar el workflow incluido en `.github/workflows/ios-build.yml` (o **Codemagic**) para compilar el proyecto `ios/` en macOS con Xcode y enviarlo a TestFlight / App Store Connect.

> El código original previo a la migración se conservó intacto en la carpeta `legacy/`.
