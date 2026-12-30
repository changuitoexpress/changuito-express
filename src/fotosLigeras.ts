/* DO NOT TRANSLATE THIS FILE - CHANGUITO EXPRESS */
// Copias ligeras (WebP de 480 px, 38 KB o menos) de las fotos del Súper que pesan
// demasiado en Supabase. La foto original no cambia: si el producto recibe otra
// foto, su nombre ya no está aquí y se muestra la nueva.
const ORIGEN = "/storage/v1/object/public/product-images/";
const COPIAS: Record<string, string> = {
  jpg: "agua-epura-20l boing-mango-500-ml brocoli-kg cafe-nescafe-clasico-200-g camel-20s camel-azul-cajetilla cerveza-corona-355ml chesterfield-20s coca-cola-lata-355-ml corona-extra-6-latas-355-ml crema-acida-lala-426-ml crema-alpura-450-ml del-valle-frut-600-ml detergente-ace-liquido-800-ml detergente-foca-liquido-1-l doritos-nacho-61-g dos-equis-xx-lager-6-latas-355-ml electrolit-625-ml frijol-negro-900-g gansito-marinela gatorade-600-ml heineken-6-latas-355-ml jabon-dove-barra-135-g jamon-de-pavo-fud-virginia-290-g leche-evaporada-carnation-clavel-360-g leche-lala-deslactosada-15-l leche-lala-entera-1-l lechuga-romana-pieza manzana-gala-kg marlboro-rojo-20s milanesa-de-pechuga-de-pollo-kg milanesa-de-res-kg modelo-especial-6-botellas-355-ml new-mix-el-jimador-473-ml pan-bimbo-blanco-680g pan-blanco-bimbo-chico-350-g pan-integral-bimbo-620-g pan-tostado-bimbo-clasico-210-g papel-higienico-petalo-4x papel-higienico-suavel-6-rollos pechuga-de-pollo-con-hueso-kg pinguinos-marinela queso-crema-philadelphia-180-g queso-manchego-lala-rebanado-400-g queso-oaxaca-400-g rastrillos-gillette sabritas-original-160-g salvo-liquido toallas-femeninas-saba-32-pz tocino-fud-ahumado-250-g topo-chico-600-ml victoria-6-latas-355-ml zanahoria-kg",
  png: "agua-bonafont-20-l-solo-liquido barritas-marinela benson-hedges-20s bistec-de-res-kg cebolla-blanca-kg chokis cloralex-el-rendidor-950-ml corona-extra-12-latas-355-ml corona-light-6-latas-355-ml galletas-marias-gamesa-420-g galletas-oreo-252-g huevo-bachoco-12-piezas huevo-blanco-bachoco-18-pz jumex-mango-1l leche-alpura-clasica-1-l molida-de-res-especial-kg molida-de-res-regular-kg monster-energy-473-ml naranja-kg papel-higienico-petalo-4-rollos pechuga-de-pollo-sin-hueso-kg pierna-de-cerdo-con-hueso-kg pina-miel-kg pinol-1-l ruffles-queso-185-g salchicha-de-pavo-san-rafael-500-g salchicha-fud-hot-dog-500-g sandia-roja-kg servilletas-petalo-420-pz sidral-mundet-600-ml submarinos-marinela-105-g",
  webp: "agua-ciel-10-l cafe-nescafe-clasico-120-g cafe-nescafe-dolca-170-g chuleta-ahumada-de-cerdo-kg chuleta-de-cerdo-natural-kg churrumais-con-limoncito-185-g coca-cola-original-3-l detergente-roma-polvo-1-kg fabuloso-1-l fanta-600-ml harina-de-maiz-maseca-1-kg huevo-blanco-san-juan-12-pz huevo-blanco-san-juan-30-pz indio-6-botellas-355-ml jabon-palmolive-barra leche-nutri-1-l leche-santa-clara-entera-1-l lucky-strike-20s modelo-especial-355ml paketaxo-quexo-208-g papel-higienico-regio-ecomax pasta-dental-colgate-triple-accion-140-ml pepsi-3-l pepsi-600-ml pollo-entero-fresco-kg queso-panela-fud-400-g shampoo-head-shoulders-180-ml takis-fuego-200-g tecate-original-6-latas-355-ml tequila-don-julio-blanco-700-ml tequila-jose-cuervo-especial-reposado-990-ml yogurt-bebible-lala-8-x-220-g yogurt-griego-oikos-sin-azucar-900-g",
};
let nombres: Set<string> | null = null;

export function fotoLigera(url: string): string {
  const i = url.indexOf(ORIGEN);
  if (i < 0) return url;
  if (!nombres) {
    nombres = new Set<string>();
    for (const ext in COPIAS) COPIAS[ext].split(" ").forEach(function (n) { nombres!.add(n + "." + ext); });
  }
  const archivo = url.slice(i + ORIGEN.length);
  return nombres.has(archivo) ? "/productos/" + archivo.replace(/\.\w+$/, ".webp") : url;
}
