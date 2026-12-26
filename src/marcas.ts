/* DO NOT TRANSLATE THIS FILE - CHANGUITO EXPRESS */
import type { Giro, Letra, Marco, Motivo } from "./merchantBrand";

// Identidad de cada negocio, tomada de su logo oficial. merchantBrand.ts
// calcula lo demás (tintas legibles, página clara, botones con contraste).
// Los negocios sin logo usan los colores de Changuito: no se inventa marca.
//
// archivo del logo en /negocios, proporción, archivo original en la base,
// marco, ambiente, giro, fondo, fondo del texto, título, botón, acento 1,
// acento 2, letra. Si el negocio cambia su logo en la base, gana el nuevo.
export type FilaMarca = readonly [string, number, string, Marco, Motivo, Giro, string, string, string, string, string, string, Letra];

export const MARCAS: Record<string, FilaMarca> = {
  // Wings Army
  "3bcdd62a-2e65-4d06-8f26-82f2220f7db7": ["wings-army", 1.0, "wings-army.jpg", "difuso", "estrellas", "alitas", "#860706", "", "#F3E6D8", "#E9D9C6", "#D5C4B0", "#5A0303", "blackops"],
  // La Barbacoa del Rey
  "48c9552e-2107-4c0c-a96d-bbd92d0ee7c2": ["la-barbacoa-del-rey", 1, "la-barbacoa-del-rey.jpg", "circulo", "sarape", "barbacoa", "#34182A", "", "#F8F4F9", "#E8E2EB", "#9A5C78", "#E8E2EB", "rye"],
  // La Birria del Flaco
  "8a1fb316-64d9-42a1-91aa-653c18cdf905": ["la-birria-del-flaco", 0.76, "la-birria-del-flaco.jpg", "tinta", "sarape", "barbacoa", "#FBE7B8", "", "#8F3A10", "#A4480F", "#DF864C", "#F2B24C", "rye"],
  // Finca Santa Veracruz
  "94cc37c5-33df-4d81-a6e4-b1c6f3ad4662": ["finca-santa-veracruz", 1.46, "finca-santa-veracruz.jpg", "fundido", "vapor", "cafe", "#291F5E", "", "#FFFFFF", "#F4E6D6", "#B5502F", "#F4E6D6", "cinzel"],
  // Carnitas San Francisco
  "a4db49e6-4036-49a1-bcae-505ed386e54b": ["carnitas-san-francisco", 1.15, "carnitas-san-francisco.jpg", "fundido", "talavera", "tacos", "#FEAC00", "", "#17365C", "#17365C", "#17365C", "#FFFFFF", "alfa"],
  // Tortas y Cemitas Cuellar
  "591bd738-79d4-4965-94f8-849a3ae4c710": ["tortas-y-cemitas-cuellar", 1.0, "tortas-y-cemitas-cuellar.jpg", "cartel", "talavera", "cemitas", "#131A5C", "", "#FFE04A", "#FFD93B", "#FFD93B", "#FFFFFF", "lobster"],
  // La Tia Sara
  "ff80948b-33ca-4444-a3fa-23ced191124d": ["la-tia-sara", 1.0, "la-tia-sara.jpg", "fundido", "picado", "cochinita", "#DA1378", "#B30C61", "#FFFFFF", "#FFFFFF", "#FFFFFF", "#7A0A42", "pacifico"],
  // Amorcito Corazon
  "d32ee8f1-6dc2-4e3a-8edb-d1d9342df2a1": ["amorcito-corazon", 1.0, "amorcito-corazon.jpg", "fundido", "olas", "sushi", "#000000", "", "#FFFFFF", "#3FC4C4", "#2FB5B8", "#FFFFFF", "bebas"],
  // Seiko
  "41ab241e-ab35-4c8c-a9e5-68df2cc19f6c": ["seiko", 1, "seiko.jpg", "circulo", "olas", "sushi", "#17120F", "", "#FFFFFF", "#D7261E", "#D7261E", "#FFFFFF", "marker"],
  // Shirushi XO
  "6306dba3-a9b2-4e15-b676-0cd59cf8f793": ["shirushi-xo", 2.69, "shirushi-xo.jpg", "fundido", "olas", "sushi", "#000000", "", "#FFFFFF", "#F26A1B", "#F26A1B", "#D7E04A", "marker"],
  // La Crepa Fresa
  "acfc5ab5-7c60-4200-907c-0558ffe00552": ["la-crepa-fresa", 1, "la-crepa-fresa.jpg", "circulo", "betun", "crepas", "#F8B7D7", "", "#7E1440", "#B81E45", "#FFFFFF", "#E8384F", "titan"],
  // Hamburguesas Las No. 1
  "85b76a79-d439-4002-8966-5ff87c9592f9": ["hamburguesas-las-no-1", 1, "hamburgesas-las-no.-1.jpg", "circulo", "feria", "burger", "#000000", "", "#FFE32B", "#FFE32B", "#FFE32B", "#FFFFFF", "alfa"],
  // Hudson
  "33a09fba-2842-4781-8fe2-7025dfaf7ced": ["hudson", 1.0, "hudson.jpg", "cartel", "ajedrez", "burger", "#161616", "", "#FFFFFF", "#C8102E", "#C8102E", "#FFFFFF", "archivo"],
  // A Toda Salsa
  "f351fb7d-b525-4287-9a15-72ffb300eacf": ["a-toda-salsa", 1, "a-toda-salsa.jpeg", "circulo", "picado", "tacos", "#D30C4B", "#A80738", "#FFFFFF", "#B6E83A", "#94D40B", "#7A0630", "titan"],
  // Abastessen
  "56cd0031-7e0f-43f4-b4a7-7c0dfab63013": ["abastessen", 1.21, "abastessen.jpg", "fundido", "cuadros", "carne", "#41125D", "", "#FFFFFF", "#F5A623", "#F5A623", "#FFFFFF", "bricolage"],
  // Almorzero
  "e1123334-b871-41ba-a816-a3536fd9a4bb": ["almorzero", 1.47, "almorzero.jpg", "fundido", "mesa", "desayuno", "#EEEFF3", "", "#7A2417", "#7A2417", "#F2B234", "#B0744E", "fredoka"],
  // Angelotti
  "2cb277e5-f450-4ff2-bc86-12936159ef86": ["angelotti", 1.45, "angelotti.jpg", "fundido", "pizza", "pizza", "#FE4D00", "#C23A00", "#FFFFFF", "#FFFFFF", "#12A086", "#FFFFFF", "alfa"],
  // Antojitos Resurrección
  "990817f4-df74-4bcd-8c30-e559529d9f0a": ["antojitos-resurreccion", 1.3, "antojitos-resurreccion.jpg", "placa", "picado", "antojo", "#1F6B2C", "", "#FFDE1D", "#FFDE1D", "#E4358A", "#FEDE1D", "rye"],
  // Asadoja
  "938b529b-d1c6-47fb-b184-aab4004488ec": ["asadoja", 0.75, "asadoja.jpg", "difuso", "brasas", "desayuno", "#18191C", "", "#FFFFFF", "#E8D21E", "#E8D21E", "#8A8A8A", "oswald"],
  // Barra de Crepas
  "bea9e19d-71d2-41c7-837a-653f6ba3b536": ["barra-de-crepas", 2.24, "barra-de-crepas.jpg", "tinta", "betun", "crepas", "#F8EEDD", "", "#2A1A10", "#7A4E16", "#B98A3A", "#E0C08A", "playfair"],
  // Biancolatte
  "b32403d8-a18d-4f9f-84b1-0d0403492f44": ["biancolatte", 3.15, "biancolatte.jpg", "fundido", "helado", "helado", "#000000", "", "#E2BE66", "#D9B45A", "#D9B45A", "#F7EFDD", "playfair"],
  // Biblos
  "52856193-fc9c-442e-b1ca-0266d2ebdcdd": ["biblos", 2.98, "biblos.png", "placa", "laceria", "libanesa", "#A90E10", "", "#FFFFFF", "#FFFFFF", "#FFFFFF", "#1E7B3A", "marcellus"],
  // Burger King
  "2fb0540f-5e5f-4f9f-82c3-5b4ee5e4ffe6": ["burger-king", 0.91, "burger-king.jpg", "fundido", "ajedrez", "burger", "#FBEEE5", "", "#C92100", "#C92100", "#FF8732", "#D62300", "fredoka"],
  // Carbón Activo
  "be863394-cfac-4c22-b23b-d00b5b367e3d": ["carbon-activo", 1.21, "carbon-activo.jpg", "luz", "brasas", "tacos", "#000000", "", "#FBF4CA", "#F2C230", "#F2B51E", "#D9531E", "bebas"],
  // Carls Jr
  "0f9127e5-2b41-400b-9dec-dc652adb7e43": ["carls-jr", 2.73, "carls-jr.jpg", "fundido", "estrellas", "burger", "#000000", "", "#FFFFFF", "#FFCB2D", "#FFCB2D", "#E4152B", "kaushan"],
  // Carnes y Cortes San Juan
  "723e11c0-7a4d-43ec-9ca3-2c784d4b6ef8": ["carnes-y-cortes-san-juan", 1, "carnes-y-cortes-san-juan.jpg", "circulo", "cuadros", "carne", "#7A160C", "", "#FFFFFF", "#F0C099", "#E46831", "#FFFFFF", "bebas"],
  // Carniceria Lulu
  "bdd46314-4fc5-4b36-a1b3-7033fc8e23d5": ["carniceria-lulu", 3.03, "carniceria-lulu.jpg", "cartel", "cuadros", "carne", "#6A1714", "", "#FFFFFF", "#FFFFFF", "#C0342B", "#D8D7DB", "oswald"],
  // Casa De Carnes Las Maravillas
  "cafabc00-735d-4af3-80fd-ffd33b1d27a4": ["casa-de-carnes-las-maravillas", 2.23, "casa-de-carnes-las-maravillas.jpg", "tinta", "cuadros", "carne", "#FAEBDD", "", "#58272D", "#58272D", "#E0763B", "#D9B9A0", "marcellus"],
  // Cemitas La Catedral
  "d42351b6-d562-472c-b171-93c494ec4b4f": ["cemitas-la-catedral", 0.99, "cemitas-la-catedral.jpg", "cartel", "talavera", "cemitas", "#F6EFD9", "", "#B24312", "#123F3C", "#E07B39", "#17807A", "alfa"],
  // Chedraui Selecto
  "c91c4222-dc7b-48b1-9139-5bddcbd3630a": ["chedraui-selecto", 1.3, "chedraui-selecto.png", "placa", "mercado", "super", "#0A47B8", "", "#FFFFFF", "#F58220", "#F58220", "#FFFFFF", "archivo"],
  // Chido Juan
  "7d133963-b914-41df-b6f9-4c7fb21fc629": ["chido-juan", 1.48, "chido-juan.jpg", "tinta", "ajedrez", "burger", "#D8EFF4", "", "#C4160F", "#C4160F", "#7FC4D4", "#DF1F17", "titan"],
  // Circle K
  "6ccd0bb8-b8f1-431f-bd17-b6388c75cfc4": ["circle-k", 1.76, "circle-k.jpg", "cartel", "mercado", "tienda", "#D5180D", "", "#FFFFFF", "#FFFFFF", "#E48A00", "#FFFFFF", "montserrat"],
  // Clama To Go
  "ca995931-774b-486c-87e3-dddb9c104e7a": ["clama-to-go", 1.01, "clama-to-go.jpg", "fundido", "luces", "bebida", "#0150B5", "", "#FFE100", "#FFE100", "#FFE100", "#E0201B", "kaushan"],
  // Cochinito Koi Koi
  "2f8947c3-26c2-4b1e-83dd-ac00e2440255": ["cochinito-koi-koi", 1.0, "cochinito-koy-koy.jpeg", "fundido", "sarape", "cochinita", "#032A44", "", "#F3DDB0", "#3FC2A4", "#1FA084", "#E9A58B", "righteous"],
  // Cuetzalan Mío
  "3a75e9dc-49e8-4a22-8573-fbbc8f479285": ["cuetzalan-mio", 1.22, "cuetzalan-mio.png", "tinta", "hojas", "desayuno", "#F4E8D4", "", "#5A2C19", "#5A2C19", "#A8663A", "#3E7C3A", "rye"],
  // D skite
  "869b6c7f-b458-4c4b-8bc1-44803a674056": ["d-skite", 1, "d-skite.jpg", "circulo", "granos", "elote", "#FFE9A8", "", "#9C4A05", "#2F6E20", "#F5A15A", "#4A9A2C", "fredoka"],
  // Dairy Queen
  "2f402495-604b-4ed1-a882-5e04ab97461b": ["dairy-queen", 1.6, "dairy-queen.jpg", "placa", "helado", "helado", "#C81F2A", "", "#FFFFFF", "#FFFFFF", "#F7941D", "#0066B3", "montserrat"],
  // Danielote
  "c826de59-b438-472a-9ac9-2811ff4baf58": ["danielote", 1.9, "danielote.jpg", "cartel", "granos", "elote", "#2F3B12", "", "#F4E04D", "#F4D03F", "#F4D03F", "#7FA32B", "pacifico"],
  // Dominos Pizza
  "275871db-d09b-4189-9422-c897a3c666ec": ["dominos-pizza", 1.02, "dominos-pizza.jpg", "fundido", "pizza", "pizza", "#0B86CC", "#075F94", "#FFFFFF", "#FFFFFF", "#E31837", "#FFFFFF", "montserrat"],
  // Domu
  "f8124235-df1f-449a-84fe-9aa38ddfa8c9": ["domu", 1.29, "domu.jpeg", "difuso", "olas", "sushi", "#0B0B0B", "", "#FFFFFF", "#C8202B", "#C8202B", "#FFFFFF", "josefin"],
  // Don Pastor
  "d9e6c895-abcd-41b8-88ed-a73f2e76ae59": ["don-pastor", 1.0, "don-pastor.jpg", "cartel", "sarape", "tacos", "#FFBB00", "", "#A00F16", "#A9101A", "#E85D0C", "#FFFFFF", "titan"],
  // El Mercadito Tepeaca
  "86a697d3-021b-431e-b45b-e82bc547b930": ["el-mercadito-tepeaca", 1, "el-mercadito-tepeaca.png", "circulo", "mercado", "fruta", "#2F5A1B", "", "#FFFFFF", "#FFFFFF", "#E0352A", "#FFFFFF", "baloo"],
  // El Pequeño Gigante
  "97b314b8-5e8b-4054-b6dc-7967a2cb11c1": ["el-pequeno-gigante", 2.9, "el-pequeno-gigante.jpg", "tinta", "petalos", "belleza", "#FCE4F2", "", "#A8237A", "#A8237A", "#E58CC4", "#3E7C5A", "playfair"],
  // El Zapata
  "35357f05-b545-41fa-944f-3c714598e5a7": ["el-zapata", 2.5, "el-zapata.jpg", "circulo", "sarape", "barbacoa", "#0A1C8C", "", "#FFFFFF", "#FFFFFF", "#5D7BFF", "#FFFFFF", "rye"],
  // Farmacias Benavides
  "943b85fc-e584-4aba-8e24-fc6d6dd32e61": ["farmacias-benavides", 4.18, "farmacias-benavides.jpg", "placa", "cruz", "farmacia", "#14469B", "", "#FFFFFF", "#FFFFFF", "#E4141A", "#FFFFFF", "bricolage"],
  // Farmacias Del Ahorro
  "6b5f669d-9b6e-4d32-a002-52de32587852": ["farmacias-del-ahorro", 1.01, "farmacias-del-ahorro.jpg", "tinta", "cruz", "farmacia", "#FFECEF", "", "#C4071F", "#C4071F", "#E50A2A", "#F3A3AE", "montserrat"],
  // Farmacias Guadalajara
  "a3ee61d0-5fea-49be-ac0e-3e9613eb7bbe": ["farmacias-guadalajara", 1.9, "farmacias-guadalajara.jpg", "placa", "cruz", "farmacia", "#0A6FB4", "", "#FFFFFF", "#FFFFFF", "#E3262B", "#7FD3F3", "archivo"],
  // Farmacias San Pablo
  "b97440e6-c22b-410e-84b5-4489db3f607c": ["farmacias-san-pablo", 1.0, "farmacias-san-pablo.jpg", "cartel", "cruz", "farmacia", "#AA0000", "", "#FFFFFF", "#FFFFFF", "#FFFFFF", "#FF6A6A", "josefin"],
  // Farmacias Similares
  "295a89ef-a667-4ca2-9df4-ca8014c68f5f": ["farmacias-similares", 2.11, "farmacias-similares.jpg", "placa", "cruz", "farmacia", "#14529D", "", "#FFFFFF", "#9BD85C", "#7CC242", "#FFFFFF", "baloo"],
  // Farmadrogueria Medina
  "3b38ea2b-e11f-4b70-9e81-67d04e363013": ["farmadrogueria-medina", 1.82, "farmadrogueria-medina.jpg", "difuso", "cruz", "farmacia", "#FC9900", "", "#10305F", "#10305F", "#FFFFFF", "#10305F", "oswald"],
  // Flautlan
  "ba68d9a4-1efe-4a07-9b2a-d5267c440c14": ["flautlan", 1.76, "flautlan.jpg", "fundido", "greca", "antojo", "#F2DEA9", "", "#7A2A18", "#7A2A18", "#B5502F", "#4F7A4A", "rye"],
  // Gallo Giro Jr
  "4b744521-bb57-4bb6-bfb1-cc59fd592506": ["gallo-giro-jr", 1.0, "gallo-giro-jr.jpg", "difuso", "feria", "pollo", "#0070CE", "#004F96", "#FFFFFF", "#FFD400", "#FFD400", "#E8251F", "titan"],
  // Guau
  "cb331153-29f6-469f-b8db-905ff390ea02": ["guau", 1, "guau.jpg", "circulo", "huellas", "mascota", "#552379", "", "#FFFFFF", "#F7C531", "#CE2079", "#F7C531", "fredoka"],
  // Hackl
  "6def46ce-df94-4c9d-9e03-ee398d8f8973": ["hackl", 1.2, "hackl.jpg", "fundido", "espigas", "pan", "#F00000", "#BE0000", "#FFFFFF", "#FFFFFF", "#FFFFFF", "#FFC2C2", "kaushan"],
  // Hospital Veterinario
  "1a07a1c8-eece-45f4-a07c-65d80c5ba723": ["hospital-veterinario", 1.69, "hospital-veterinario.jpg", "tinta", "huellas", "mascota", "#DFF4F8", "", "#2F4247", "#127187", "#51B8D0", "#8CCEDD", "josefin"],
  // Karamella
  "c7ea119a-1a6b-41d9-8e48-95481c9a2a33": ["karamella", 1, "karamella.jpg", "circulo", "rayas", "postre", "#FDCED1", "", "#7A2C37", "#8E3140", "#FDF5B7", "#D4748D", "pacifico"],
  // KFC
  "242a3610-1201-4612-9f52-1106e1291861": ["kfc", 1.07, "kfc.jpg", "placa", "rayas", "pollo", "#B80019", "", "#FFFFFF", "#FFFFFF", "#FFFFFF", "#1A1A1A", "alfa"],
  // La Almeja
  "725a1b1c-5fdf-4ba1-91e8-ee9aac8f8776": ["la-almeja", 1.0, "la-almeja.jpeg", "cartel", "mar", "mar", "#2D509D", "", "#FFFFFF", "#7FD4F2", "#48B4DC", "#FFFFFF", "baloo"],
  // La Almendra
  "cee04c3f-437b-4814-b55b-b75c9f653f26": ["la-almendra", 2.5, "la-almendra.jpg", "tinta", "espigas", "pan", "#F7ECDC", "", "#5C3A20", "#5C3A20", "#C99B62", "#826550", "playfair"],
  // La Barbaquita
  "54743bae-5073-4f5d-ae00-0f1296986348": ["la-barbaquita", 2.2, "la-barbaquita.jpg", "fundido", "sarape", "barbacoa", "#F50909", "#BC0000", "#FFFFFF", "#FFFFFF", "#FFFFFF", "#7A0000", "alfa"],
  // La Canasta de la 43
  "cc2d9bcf-0a88-4bbd-9e1e-5878f1d1f8b7": ["la-canasta-de-la-43", 1, "la-canasta-de-la-43.jpeg", "circulo", "mercado", "fruta", "#CBF542", "", "#33210F", "#3F2918", "#FF8A1E", "#FFFFFF", "lobster"],
  // La Comer
  "fca4f44b-009a-4cdc-bc01-de186a0b387d": ["la-comer", 3.68, "la-comer.jpg", "tinta", "mercado", "super", "#EDF7DE", "", "#376A00", "#376A00", "#EA4F1B", "#9CCF5A", "nunito"],
  // La Europea
  "ec04a0b2-fded-4ac1-a82d-902b987e3fca": ["la-europea", 1, "la-europea.jpg", "circulo", "betun", "postre", "#8FEBD2", "", "#8E1F1C", "#9E2623", "#FFFFFF", "#CB3F3B", "abril"],
  // La Gran Pastora
  "ccc245bf-0416-493b-b90c-1a0a3e08139a": ["la-gran-pastora", 1.0, "la-pastora.jpg", "cartel", "vaca", "lacteo", "#FB522B", "#B21A3A", "#FFFFFF", "#FFE2A8", "#F2A93B", "#FFFFFF", "kaushan"],
  // La Marea
  "be177ecb-8681-438a-aeb3-2d33087c6c44": ["la-marea", 1.22, "la-marea.jpg", "tinta", "mar", "mar", "#FBEDE7", "", "#8A2424", "#8A2424", "#C08282", "#E3B9AE", "cinzel"],
  // La Oriental
  "1d74567a-9073-4485-814b-c315273e74f7": ["la-oriental", 1.35, "la-oriental.jpg", "difuso", "laceria", "tacos", "#571C19", "", "#F2CE8B", "#E0AF5C", "#C98A3A", "#F2CE8B", "alfa"],
  // La Piccolina
  "ff99d500-2b8f-4a0a-a3ea-5075ad9b27e2": ["la-piccolina", 1.04, "la-piccolina.jpg", "fundido", "vaca", "lacteo", "#0E3F8F", "", "#FFFFFF", "#F6A04A", "#F08A24", "#FFFFFF", "fraunces"],
  // La Postreria
  "f6a4f110-9557-4c9d-b924-2245bbd25714": ["la-postreria", 1.0, "la-postreria.jpg", "cartel", "rayas", "postre", "#5E1F05", "", "#FFF489", "#FFF489", "#FFF28A", "#9B5A30", "pacifico"],
  // La Salsa Premier
  "b0b06e7b-16b3-426f-afc1-3b68d531e216": ["la-salsa-premier", 1.39, "la-salsa-premier.jpg", "fundido", "picado", "tacos", "#000000", "", "#FFE23B", "#FFE23B", "#E0261B", "#3DB7D9", "kaushan"],
  // La Suprema Salsa
  "e8a68afc-8e7d-482a-8217-d0e8914b2844": ["la-suprema-salsa", 1.2, "la-suprema-salsa.jpg", "tinta", "greca", "tacos", "#FBE4C4", "", "#A01210", "#A81410", "#E88A2A", "#211512", "lobster"],
  // La Zarza
  "247e2693-92ca-4e87-84a6-410aaa8e0574": ["la-zarza", 1.0, "la-zarza.jpg", "cartel", "betun", "postre", "#7E008F", "", "#FFFFFF", "#FFB3DA", "#F26BB5", "#FFFFFF", "pacifico"],
  // Las Marquesitas
  "3aa2d81c-5ad3-46cd-8907-42cef884cd69": ["las-marquesitas", 1.0, "las-marquesitas.jpg", "fundido", "waffle", "crepas", "#D61015", "#A50A0E", "#FFFFFF", "#F9C52B", "#F9C52B", "#FFFFFF", "fredoka"],
  // Las Rapichelas
  "36149c9e-6689-4d07-8d1e-c3bb3b8017d8": ["las-rapichelas", 2.94, "las-rapichelas.jpg", "fundido", "luces", "bebida", "#030303", "", "#FFFFFF", "#D3202A", "#D3202A", "#5DBB46", "oswald"],
  // Little Caesars
  "0e4bc8f7-5998-40f0-8559-c976b445751d": ["little-caesars", 0.67, "little-caesars.jpg", "fundido", "pizza", "pizza", "#FE4D00", "#BF3900", "#FFFFFF", "#FFFFFF", "#431D0D", "#FFFFFF", "abril"],
  // Margu
  "8a025a42-2d05-454b-b661-04095ad8499b": ["margu", 2.15, "margu.jpg", "fundido", "deco", "postre", "#7E3D17", "", "#FFFFFF", "#F3E2D2", "#C1A592", "#F3E2D2", "josefin"],
  // McCarthys
  "149825e2-fa31-4ae1-8fd2-1127a775d352": ["mccarthys", 1, "mccarthys.jpg", "circulo", "luces", "burger", "#0E3B14", "", "#FFFFFF", "#FFFFFF", "#8FD694", "#E0A95A", "alfa"],
  // McDonalds
  "df800d3a-0cee-4636-aeda-72b500cd1124": ["mcdonalds", 1.0, "mcdonalds.jpg", "difuso", "feria", "burger", "#AC0215", "", "#FFC72C", "#FFC72C", "#FFC72C", "#FFFFFF", "nunito"],
  // Mi Rey Fresas
  "b481a08a-a466-446c-84ac-901b615a443e": ["mi-rey-fresas", 2.56, "mi-rey-fresas.jpg", "tinta", "betun", "fresas", "#FFE3EA", "", "#A3123C", "#A3123C", "#F06C8C", "#3E9A4A", "josefin"],
  // Mi Viejo Cafe
  "4a452cfd-2ec6-4f30-aeb2-6be95212f02b": ["mi-viejo-cafe", 1.17, "mi-viejo-cafe.jpg", "fundido", "vapor", "cafe", "#000000", "", "#FFFFFF", "#FFFFFF", "#9A9A9A", "#FFFFFF", "playfair"],
  // Milamour
  "2cd01b03-de0a-4635-bb13-9314dfeefac6": ["milamour", 1.23, "milamour.jpeg", "fundido", "espigas", "cafe", "#FFE7DB", "", "#7F3F2B", "#7F3F2B", "#D29782", "#E0A78F", "marcellus"],
  // Moyo
  "4091869f-d363-4f03-8743-04a1dc4ed2ab": ["moyo", 3.13, "moyo.jpg", "tinta", "helado", "helado", "#FFECE8", "", "#C00808", "#C00808", "#A5CF4A", "#FA6A6A", "rounded"],
  // Obento
  "73361d77-d20c-47f1-a01b-2b22a2e04f49": ["obento", 1.08, "obento.jpg", "tinta", "olas", "sushi", "#F6EFE4", "", "#1A1A1A", "#B80F13", "#D41518", "#1A1A1A", "bebas"],
  // Ocho 30
  "bd250902-72cb-47c2-8d24-1044451d9a93": ["ocho-30", 3.08, "ocho-30.jpg", "fundido", "deco", "desayuno", "#000000", "", "#FFFFFF", "#FFFFFF", "#8A8A8A", "#FFFFFF", "oswald"],
  // Office Depot
  "897886a3-66c2-4a65-b0a9-95839395f2e5": ["office-depot", 2.13, "office-depot.jpg", "fundido", "cuaderno", "papel", "#F2001B", "#BC0015", "#FFFFFF", "#FFFFFF", "#FFFFFF", "#1A1A1A", "alfa"],
  // Ofix
  "d1165e5d-0285-4d98-bba0-89b1e7e80c0d": ["ofix", 2.42, "ofix.jpg", "tinta", "cuaderno", "papel", "#FCE6E7", "", "#B8121A", "#B8121A", "#ED1C25", "#F4A6AA", "montserrat"],
  // Oxxo
  "f70186db-0846-4051-942d-046993ad3615": ["oxxo", 1.76, "oxxo.jpg", "fundido", "mercado", "tienda", "#C42424", "", "#FFFFFF", "#FFC93A", "#F5B81C", "#FFFFFF", "archivo"],
  // Panaderia El Rosario
  "514eee0b-1876-4243-a03b-6ff8a7506256": ["panaderia-el-rosario", 1.8, "panaderia-el-rosario.jpg", "tinta", "espigas", "pan", "#F5E7D3", "", "#5C2E01", "#5C2E01", "#C99A5B", "#A8743A", "lobster"],
  // Papelomas
  "42635578-0281-4d20-8843-673db44518ce": ["papelomas", 2.19, "papelomas.jpeg", "fundido", "cuaderno", "papel", "#559D9A", "#2A6663", "#FFFFFF", "#FFFFFF", "#FFFFFF", "#1F5350", "pacifico"],
  // Petco
  "cd90f173-0131-4555-8e93-e5e395fc7454": ["petco", 1.0, "petco.jpg", "fundido", "huellas", "mascota", "#001572", "", "#FFFFFF", "#FFFFFF", "#6C95FF", "#FFFFFF", "nunito"],
  // Pollo Feliz
  "d09f760d-92f8-46d0-b4e4-1725778e4361": ["pollo-feliz", 1, "pollo-feliz.jpg", "circulo", "feria", "pollo", "#A3121B", "", "#FFD84A", "#FFD84A", "#F4B41A", "#FFFFFF", "lobster"],
  // Prissa
  "f3aba4dc-64ca-469f-8a5b-f9f9ac442465": ["prissa", 3.94, "prissa.jpg", "fundido", "luces", "vino", "#000000", "", "#E6DDB8", "#DCD3AF", "#A2916F", "#B3364A", "josefin"],
  // Productos Del Norte
  "2a89904d-fd8d-49d5-a11e-27dcae102699": ["productos-del-norte", 1.0, "productos-del-norte.jpg", "cartel", "brasas", "carne", "#160402", "", "#F5A52A", "#F0990D", "#D3391C", "#F0990D", "rye"],
  // Rickis
  "1775d930-5461-4074-bfb5-d6565c4c9c49": ["rickis", 1.0, "rickis.jpg", "tinta", "sarape", "tacos", "#FFE7B0", "", "#B00008", "#B00008", "#F5A300", "#F61D1A", "abril"],
  // Rock N Wok
  "4cace838-00f8-43fe-9f97-233bc0599028": ["rock-n-wok", 1.17, "rock-n-wok.jpg", "fundido", "olas", "sushi", "#000000", "", "#FFFFFF", "#F5B81C", "#F5B81C", "#FFFFFF", "oswald"],
  // Ryc
  "f48858eb-dfb7-4c0a-86d3-54442c58b328": ["ryc", 1, "ryc.jpg", "circulo", "cuadros", "carne", "#FFF0BD", "", "#A81016", "#A81016", "#7DB32B", "#F6C21C", "alfa"],
  // Santa Clara
  "3d7a175e-4bc7-48db-8798-a584f22ee91e": ["santa-clara", 0.76, "santa-clara.jpg", "fundido", "vaca", "helado", "#B80056", "", "#FFFFFF", "#FFFFFF", "#FFFFFF", "#F5B6D2", "abril"],
  // Seven Eleven
  "f72dce87-e8d8-4d2d-b137-83cc55c2f230": ["seven-eleven", 0.92, "seven-eleven.jpg", "fundido", "mercado", "tienda", "#006B41", "", "#FFFFFF", "#FFFFFF", "#F47A20", "#EE2526", "montserrat"],
  // Sirloncito Prime
  "66d592f4-4922-43b3-9a0a-dfc1e4edc9ef": ["sirloncito-prime", 1.34, "sirloncito-prime.jpg", "difuso", "deco", "tacos", "#151515", "", "#FFFFFF", "#FFFFFF", "#9A9A9A", "#FFFFFF", "cinzel"],
  // Starbucks
  "6d30dcc6-ee8f-4de4-8166-a2db10f80d56": ["starbucks", 1, "starbucks.jpg", "circulo", "vapor", "cafe", "#00552A", "", "#FFFFFF", "#FFFFFF", "#6FBF8B", "#FFFFFF", "nunito"],
  // Stop By Ramen
  "3c4f7a15-d8aa-412e-b8d6-b1e92efd3adc": ["stop-by-ramen", 0.76, "stop-by-ramen.png", "tinta", "olas", "sushi", "#FBEBDC", "", "#A03F0C", "#A03F0C", "#CD6729", "#1A1A1A", "oswald"],
  // Subway
  "c6ead354-378e-404d-b50c-e443ad5f6716": ["subway", 4.15, "subway.jpg", "placa", "hojas", "torta", "#00703A", "", "#FFFFFF", "#FEC003", "#FEC003", "#FFFFFF", "archivo"],
  // Super Rola
  "ff847d38-04a5-4bf0-be99-32b55f3aa26c": ["super-rola", 3.02, "super-rola.jpg", "fundido", "mercado", "tienda", "#FD2017", "#BC120B", "#FFFFFF", "#FFD25F", "#FFC94D", "#FFFFFF", "archivo"],
  // Sushi Seven
  "83fc2123-ee6a-497a-bdfc-ffe269cd9c6f": ["sushi-seven", 1.09, "sushi-seven.jpg", "difuso", "olas", "sushi", "#000000", "", "#FFFFFF", "#8FF013", "#81E803", "#FFFFFF", "josefin"],
  // SushiItto
  "9c3e48ad-4e51-42f9-9632-fb96339b0d7e": ["sushiitto", 1.0, "sushiitto.jpg", "cartel", "olas", "sushi", "#5E2A7E", "", "#FFFFFF", "#FFFFFF", "#E0407B", "#FFFFFF", "fraunces"],
  // Taco Cabo
  "ab69b290-c8ea-40f1-b9d3-b83851ceb8f5": ["taco-cabo", 0.91, "taco-cabo.jpg", "tinta", "mar", "mar", "#D9EFF9", "", "#272A60", "#272A60", "#2D8FD0", "#F47A20", "titan"],
  // Tacos El Diego
  "07548571-6572-4bad-ad95-614483683dfb": ["tacos-el-diego", 2.0, "tacos-el-diego.jpg", "tinta", "sarape", "tacos", "#FDE3CF", "", "#1B2250", "#1B2250", "#E0642A", "#F5B84A", "righteous"],
  // Tagers
  "6aeab895-82c5-4b99-8746-5aea684856d8": ["tagers", 1.14, "tagers.png", "difuso", "petalos", "desayuno", "#F87F1D", "#B04A05", "#FFFFFF", "#FFFFFF", "#FFFFFF", "#FFD7AE", "josefin"],
  // Tarlets Coffee
  "57889415-eabe-47c7-acba-b72c3f8da969": ["tarlets-coffee", 3.02, "tarlets-coffee.jpg", "tinta", "vapor", "cafe", "#FAE5EC", "", "#95133F", "#95133F", "#D596AC", "#C2708E", "playfair"],
  // The Greenbite
  "add811fb-2d50-49b9-b261-d4d211dd8cbf": ["the-greenbite", 2.18, "the-greenbite.jpg", "fundido", "hojas", "sano", "#2F7B23", "", "#FFFFFF", "#FFFFFF", "#8FCB7E", "#E8606A", "lobster"],
  // The Italian Coffee
  "6c6718ad-4664-46d2-84e0-175a19ef0c88": ["the-italian-coffee", 1.0, "the-italian-coffee.jpg", "cartel", "vapor", "cafe", "#01472E", "", "#EBD3A0", "#DDBB78", "#D6B36A", "#5FBF96", "abril"],
  // The Pets Shop
  "12421241-56ab-4744-ba56-a9615b4bc929": ["the-pets-shop", 1.15, "the-pets-shop.jpg", "tinta", "huellas", "mascota", "#FFEDD3", "", "#934A00", "#934A00", "#F48802", "#F9C27A", "nunito"],
  // Therese
  "c7aa5b3f-150c-4e10-ad8b-792b9000094b": ["therese", 3.27, "therese.jpg", "cartel", "betun", "postre", "#1C1B30", "", "#FFFFFF", "#FFFFFF", "#D8262E", "#4EA1B3", "pacifico"],
  // Tiendas 3B
  "83f9972e-9bb5-40e4-86af-37c41f551242": ["tiendas-3b", 1.0, "tiendas-3b.jpg", "cartel", "mercado", "tienda", "#C2101A", "", "#FFFFFF", "#FFFFFF", "#FFFFFF", "#8A0A12", "nunito"],
  // Toks
  "2f6aa46f-7eae-4404-88c5-12d47c74de00": ["toks", 1.53, "toks.jpg", "fundido", "mesa", "desayuno", "#000000", "", "#FFFFFF", "#FFFFFF", "#9A9A9A", "#FFFFFF", "bricolage"],
  // Vineria
  "d2880ea5-7c20-461c-80bf-3281a0eaf27b": ["vineria", 1.0, "vineria.jpg", "cartel", "luces", "vino", "#4A2006", "", "#FFFFFF", "#F2C48E", "#E5A35A", "#CB0F21", "oswald"],
  // Wafflegg
  "8db644c3-67e2-4664-8967-230d10f4a170": ["wafflegg", 1.0, "wafflegg.jpg", "difuso", "waffle", "crepas", "#0E100F", "", "#FFC802", "#FFC802", "#FFC802", "#FFFFFF", "fraunces"],
  // Walmart
  "30842970-1fbd-40b5-aea6-653f82d9efd0": ["walmart", 0.89, "walmart.jpg", "fundido", "mercado", "super", "#0053E2", "", "#FFFFFF", "#FFC220", "#FFC220", "#FFFFFF", "bricolage"],
  // Wild Fork
  "97f75580-ffdd-4479-bfbe-f03009a7e7e9": ["wild-fork", 1, "wild-fork.jpg", "circulo", "cuadros", "carne", "#FBE6DC", "", "#B52B00", "#B52B00", "#E53702", "#F2B39C", "abril"],
  // Wingstop
  "2a27a57c-1fba-4a77-885a-a4d88d62f0c1": ["wingstop", 2.4, "wingstop.jpg", "fundido", "estrellas", "alitas", "#258743", "#16602D", "#FFFFFF", "#FFFFFF", "#FFFFFF", "#B6D5BE", "righteous"],
  // Tortilleria Los Hijos del Maiz
  "daa19dc4-5113-4a94-a5cf-937be64bfbbc": ["tortilleria-los-hijos-del-maiz", 1.0, "tortilleria-los-hijos-del-maiz.jpg", "cartel", "granos", "antojo", "#174F86", "", "#FFFFFF", "#F3D96B", "#F3D96B", "#5CC3D6", "righteous"],
  // Gastromar
  "1bcb3aca-ed72-4278-9a30-89cc8b3113e5": ["gastromar", 2.09, "gastromar.jpg", "luz", "mar", "mar", "#0A0A0A", "", "#FFFFFF", "#E9E9E9", "#8A8A8A", "#FFFFFF", "cinzel"],
  // La Berenjena
  "0914c8be-d8ed-4740-911e-79e3d87be927": ["la-berenjena", 1.0, "la-berenjena.jpg", "fundido", "pizza", "pizza", "#FFF4CA", "", "#3A352B", "#3A352B", "#615D51", "#A79D78", "marcellus"],
  // Panareo
  "7b1433ed-db3a-42f8-8e67-4df7b9fd2c3b": ["panareo", 2.57, "panareo.jpg", "fundido", "pizza", "pizza", "#000000", "", "#FFFFFF", "#FFFFFF", "#9A9A99", "#FFFFFF", "archivo"],
  // Ahumados Pollos y Costillas
  "472bac6b-4f09-46d7-ba33-f26e2f9e38d4": ["ahumados-pollos-y-costillas", 1.09, "ahumados-pollos-y-costillas.jpg", "luz", "brasas", "pollo", "#000000", "", "#F5A03A", "#F2952B", "#F2952B", "#D9531E", "bebas"],
  // Pozoleria Matamoros
  "693abfb6-f92f-4367-993a-a30a09deff12": ["pozoleria-matamoros", 1.0, "pozoleria-matamoros.jpg", "cartel", "greca", "pozole", "#B00310", "", "#FFFFFF", "#FFC46B", "#F07F1A", "#FFFFFF", "alfa"],
  // Pozoleria Santa Maria
  "658a4805-a38e-431e-9983-3f62ef538db3": ["pozoleria-santa-maria", 1.41, "pozoleria-santa-maria.jpg", "placa", "picado", "pozole", "#0E6F68", "", "#FFFFFF", "#FFD0E0", "#F0568F", "#F5B32F", "fredoka"],
  // Los Aguacates
  "9e734d09-3480-4754-9ed0-9b59481004a7": ["los-aguacates", 1.0, "los-aguacates.jpg", "cartel", "hojas", "tacos", "#3A1512", "", "#DDE285", "#A9CB55", "#8DB03A", "#C9372B", "kaushan"],
  // Lavandería Express
  "43167f1f-6525-41ce-b0c5-0798dadf1997": ["", 1, "", "icono", "jabon", "lavanderia", "#015AB4", "", "#FFFFFF", "#FED711", "#FFFFFF", "#FED711", "lilita"],
  // Clínica Veterinaria
  "8feeb412-91c3-43e1-a4a6-4ed3d364d44e": ["", 1, "", "icono", "huellas", "mascota", "#07792C", "", "#FFFFFF", "#FED711", "#FED711", "#FFFFFF", "lilita"],
  // Jarochos Pizza
  "56045825-b618-4ce4-bee1-96ff68b82755": ["", 1, "", "icono", "pizza", "pizza", "#D9000D", "", "#FFFFFF", "#FED711", "#FED711", "#FFFFFF", "lilita"],
  // Waldo s
  "5a9bf520-87a5-40ea-8da3-e046da604ce4": ["", 1, "", "icono", "mercado", "tienda", "#015AB4", "", "#FFFFFF", "#FED711", "#FED711", "#FFFFFF", "lilita"],
  // PetShop Lomas
  "b9adb436-b383-4faa-b0f2-22a401859cfb": ["", 1, "", "icono", "huellas", "mascota", "#FED711", "", "#14231B", "#07792C", "#F90109", "#07792C", "lilita"],
  // Pizzas Lomas Park
  "b1e52452-4b5b-4604-8236-0fde294efacd": ["", 1, "", "icono", "pizza", "pizza", "#07792C", "", "#FFFFFF", "#FED711", "#FED711", "#F90109", "lilita"],
  // Vittorio's Pizza
  "ccc40ceb-89cb-4def-aa2b-af743a234aa5": ["", 1, "", "icono", "pizza", "pizza", "#FED711", "", "#14231B", "#D9000D", "#D9000D", "#07792C", "lilita"],
};
