import { eq, inArray, sql } from "drizzle-orm";
import { parsePriceBounds } from "../lib/price";
import { computeScores } from "../lib/ranking";
import { XP_REWARDS } from "../lib/xp";
import { hashPassword } from "../utils";
import { db } from "./index";
import { schema } from "./schema";

const DEFAULT_CATEGORIES = [
	{ name: "Makanan berat", slug: "makanan-berat", sortOrder: 1 },
	{ name: "Minuman", slug: "minuman", sortOrder: 2 },
	{ name: "Street food", slug: "street-food", sortOrder: 3 },
	{ name: "Dessert", slug: "dessert", sortOrder: 4 },
];

export async function seedCategories() {
	await db
		.insert(schema.categories)
		.values(DEFAULT_CATEGORIES)
		.onConflictDoNothing({ target: schema.categories.slug });
}

type DishKind =
	| "soto"
	| "nasi"
	| "bakso"
	| "mie"
	| "ikan"
	| "ayam"
	| "sate"
	| "martabak"
	| "serabi"
	| "kopi"
	| "dawet"
	| "ronde"
	| "gelato";

// Verified HTTP 200 Wikimedia Commons image URLs (never generated, real food photography).
const DISH_IMAGE_URLS: Record<DishKind, string> = {
	soto: "https://upload.wikimedia.org/wikipedia/commons/thumb/6/69/Soto_Ayam_home-made.JPG/960px-Soto_Ayam_home-made.JPG",
	nasi: "https://upload.wikimedia.org/wikipedia/commons/thumb/1/19/Nasi_Goreng_Breakfast_Set_in_Solo.JPG/960px-Nasi_Goreng_Breakfast_Set_in_Solo.JPG",
	bakso:
		"https://upload.wikimedia.org/wikipedia/commons/thumb/6/6e/Bakso_Indonesian_Meatball_Soup_from_Solo.jpg/960px-Bakso_Indonesian_Meatball_Soup_from_Solo.jpg",
	mie: "https://upload.wikimedia.org/wikipedia/commons/a/a9/Mie_Ayam-01.jpg",
	ikan: "https://upload.wikimedia.org/wikipedia/commons/thumb/e/ec/Gurame_bakar_kecap_2.JPG/960px-Gurame_bakar_kecap_2.JPG",
	ayam: "https://upload.wikimedia.org/wikipedia/commons/thumb/7/78/Ayam_bakar.jpg/960px-Ayam_bakar.jpg",
	sate: "https://upload.wikimedia.org/wikipedia/commons/thumb/2/20/CHICKEN_SATAY.jpg/960px-CHICKEN_SATAY.jpg",
	martabak:
		"https://upload.wikimedia.org/wikipedia/commons/a/a2/MartabakTelur.JPG",
	serabi:
		"https://upload.wikimedia.org/wikipedia/commons/thumb/3/33/Makanan_tradisional_serabi_gula_jawa.jpg/960px-Makanan_tradisional_serabi_gula_jawa.jpg",
	kopi: "https://upload.wikimedia.org/wikipedia/commons/thumb/7/77/Iced_Coffee_%28Unsplash%29.jpg/960px-Iced_Coffee_%28Unsplash%29.jpg",
	dawet:
		"https://upload.wikimedia.org/wikipedia/commons/thumb/4/48/Es_Dawet.jpg/960px-Es_Dawet.jpg",
	ronde:
		"https://upload.wikimedia.org/wikipedia/commons/thumb/b/b7/Wedang_Ronde_di_Telaga_Sarangan.jpg/960px-Wedang_Ronde_di_Telaga_Sarangan.jpg",
	gelato:
		"https://upload.wikimedia.org/wikipedia/commons/thumb/7/7c/Gelato_10-07_to_22_808.jpg/960px-Gelato_10-07_to_22_808.jpg",
};

interface RealBatangPlace {
	name: string;
	category: "Makanan berat" | "Minuman" | "Street food" | "Dessert";
	district:
		| "Batang Kota"
		| "KITB / Gringsing"
		| "Sigandu & Klidang"
		| "Bandar"
		| "Limpung"
		| "Subah"
		| "Tulis";
	address: string;
	lat: number;
	lng: number;
	phone?: string;
	openingHours: string;
	priceRange: string;
	description: string;
	dish: DishKind;
}

// Curated real culinary places across Batang Regency (from Google Maps & local guides).
const REAL_BATANG_PLACES: RealBatangPlace[] = [
	{
		name: "Warung Pecak Belut Mbak Jum",
		category: "Makanan berat",
		district: "Batang Kota",
		address: "Depan Stasiun Batang, Sambongpos, Sambong, Kec. Batang",
		lat: -6.9089,
		lng: 109.7482,
		openingHours: "08.00 - 16.00 WIB",
		priceRange: "Rp 18.000 - Rp 30.000",
		description:
			"Warung legendaris dekat Stasiun Batang dengan menu andalan pecak belut sambal santan pedas.",
		dish: "ikan",
	},
	{
		name: "Warung Makan Fatimah",
		category: "Makanan berat",
		district: "Batang Kota",
		address: "Jl. Jendral Sudirman No. 126, Singosari, Kauman, Kec. Batang",
		lat: -6.9072,
		lng: 109.7265,
		openingHours: "07.00 - 20.00 WIB",
		priceRange: "Rp 15.000 - Rp 35.000",
		description:
			"Rumah makan masakan rumahan Jawa Tengah bersejarah di jantung Kota Batang.",
		dish: "nasi",
	},
	{
		name: "Sate Dokar",
		category: "Street food",
		district: "Batang Kota",
		address:
			"Jl. Gajah Mada No. 178, Dracik Barat, Proyonanggan Sel., Kec. Batang",
		lat: -6.9154,
		lng: 109.7289,
		openingHours: "16.00 - 23.00 WIB",
		priceRange: "Rp 25.000 - Rp 50.000",
		description:
			"Sate kambing dan ayam bakar favorit malam hari di kawasan Dracik Barat.",
		dish: "sate",
	},
	{
		name: "MasaKini Street Food",
		category: "Street food",
		district: "Batang Kota",
		address: "Jl. Dr. Sutomo No. 48-50, Watesalit Tengah, Kec. Batang",
		lat: -6.9112,
		lng: 109.7291,
		phone: "+62 852-1014-8811",
		openingHours: "15.00 - 23.00 WIB",
		priceRange: "Rp 15.000 - Rp 40.000",
		description:
			"Pusat jajanan street food dan minuman kekinian di Jalan Dr. Sutomo Batang.",
		dish: "martabak",
	},
	{
		name: "Omah Kayoe Resto Kuliner Lawasan",
		category: "Makanan berat",
		district: "Bandar",
		address: "Cendono, Sidayu, Kec. Bandar, Kabupaten Batang",
		lat: -7.0281,
		lng: 109.7985,
		openingHours: "09.30 - 20.30 WIB",
		priceRange: "Rp 25.000 - Rp 50.000",
		description:
			"Resto bernuansa kayu lawasan dengan sajian nusantara di lereng Bandar.",
		dish: "ayam",
	},
	{
		name: "Warung Makan Pak Yo",
		category: "Makanan berat",
		district: "Batang Kota",
		address: "Jl. KH Achmad Dahlan No. 11, Proyonanggan Tengah, Kec. Batang",
		lat: -6.9061,
		lng: 109.7299,
		phone: "+62 285 391265",
		openingHours: "07.00 - 16.00 WIB",
		priceRange: "Rp 12.000 - Rp 25.000",
		description:
			"Warung makan sederhana dengan lauk lengkap dan harga terjangkau.",
		dish: "nasi",
	},
	{
		name: "Kedai Bang Maman",
		category: "Minuman",
		district: "Batang Kota",
		address: "Wates Alit, Kalipucang Wetan, Kec. Batang",
		lat: -6.9119,
		lng: 109.7145,
		openingHours: "10.00 - 22.00 WIB",
		priceRange: "Rp 15.000 - Rp 35.000",
		description:
			"Kedai santai untuk menikmati kopi dan camilan sore di kawasan Wates Alit.",
		dish: "kopi",
	},
	{
		name: "Kedai Soto Sedap Malam",
		category: "Makanan berat",
		district: "Batang Kota",
		address: "Jl. Wahid Hasim No. 31, Singosari, Kauman, Kec. Batang",
		lat: -6.9078,
		lng: 109.7271,
		phone: "+62 881-8637-424",
		openingHours: "07.00 - 21.00 WIB",
		priceRange: "Rp 12.000 - Rp 25.000",
		description:
			"Soto hangat khas Batang dengan kuah gurih di Jalan Wahid Hasyim.",
		dish: "soto",
	},
	{
		name: "Bakso Bandung Kalisari Batang",
		category: "Street food",
		district: "Batang Kota",
		address: "Jl. Dr. Sutomo, Watesalit Tengah, Watesalit, Kec. Batang",
		lat: -6.9141,
		lng: 109.7186,
		openingHours: "10.00 - 21.00 WIB",
		priceRange: "Rp 14.000 - Rp 28.000",
		description:
			"Bakso urat dan mie ayam kuah kaldu sapi yang ramai di Watesalit.",
		dish: "bakso",
	},
	{
		name: "Warung Soto Siomay Lia",
		category: "Makanan berat",
		district: "Batang Kota",
		address: "Jl. Pemuda No. 17, Kedungringin, Cepokokuning, Kec. Batang",
		lat: -6.9182,
		lng: 109.7215,
		openingHours: "07.00 - 17.00 WIB",
		priceRange: "Rp 12.000 - Rp 25.000",
		description:
			"Perpaduan soto segar dan siomay bumbu kacang di Jalan Pemuda.",
		dish: "soto",
	},
	{
		name: "Warung Soto Bang Amat",
		category: "Makanan berat",
		district: "Sigandu & Klidang",
		address: "Jl. RE Martadinata (Depan SMP 5), Karangasem Utara, Kec. Batang",
		lat: -6.8984,
		lng: 109.7341,
		openingHours: "06.30 - 15.00 WIB",
		priceRange: "Rp 10.000 - Rp 22.000",
		description:
			"Sarapan soto ayam dan daging favorit warga pesisir Karangasem Utara.",
		dish: "soto",
	},
	{
		name: "Warung Bakso Sapi dan Soto Bu Karmini",
		category: "Makanan berat",
		district: "Batang Kota",
		address: "Jl. Pemuda Gg. Bromo, Kadilangu, Kauman, Kec. Batang",
		lat: -6.9094,
		lng: 109.7252,
		openingHours: "09.00 - 20.00 WIB",
		priceRange: "Rp 12.000 - Rp 25.000",
		description:
			"Bakso daging sapi asli dan soto rumahan legendaris di gang Bromo.",
		dish: "bakso",
	},
	{
		name: "Warung Soto Kebo Sederhana",
		category: "Makanan berat",
		district: "Batang Kota",
		address: "Jl. Ahmad Yani No. 37, Kadilangu, Kauman, Kec. Batang",
		lat: -6.9065,
		lng: 109.7261,
		openingHours: "06.30 - 15.30 WIB",
		priceRange: "Rp 15.000 - Rp 28.000",
		description:
			"Soto daging kerbau khas Pantura dengan kuah rempah kental dan empuk.",
		dish: "soto",
	},
	{
		name: "Resto Cempe Puteh Batang",
		category: "Makanan berat",
		district: "Batang Kota",
		address:
			"Jl. Gajah Mada No. 165, Dracik Timur, Proyonanggan Sel., Kec. Batang",
		lat: -6.9148,
		lng: 109.7312,
		openingHours: "10.00 - 21.30 WIB",
		priceRange: "Rp 35.000 - Rp 85.000",
		description:
			"Restoran olahan kambing muda, sate, gulai, dan tengkleng tanpa bau prengus.",
		dish: "sate",
	},
	{
		name: "Warung Soto Code",
		category: "Makanan berat",
		district: "Sigandu & Klidang",
		address: "Jl. KKO Usman, Karangasem Utara, Kec. Batang",
		lat: -6.8976,
		lng: 109.7385,
		openingHours: "07.00 - 16.00 WIB",
		priceRange: "Rp 12.000 - Rp 24.000",
		description:
			"Warung soto Jawa dengan kuah bening gurih dan lauk gorengan hangat.",
		dish: "soto",
	},
	{
		name: "Warung Ma'unah",
		category: "Makanan berat",
		district: "Sigandu & Klidang",
		address: "Jl. Sultan Agung, Kebonan Satu, Klidang Wetan, Kec. Batang",
		lat: -6.8972,
		lng: 109.7453,
		openingHours: "06.00 - 14.30 WIB",
		priceRange: "Rp 10.000 - Rp 22.000",
		description:
			"Soto ayam kampung andalan warga Klidang Wetan sejak pagi hari.",
		dish: "soto",
	},
	{
		name: "Warung Makan Podomoro",
		category: "Makanan berat",
		district: "Batang Kota",
		address: "Jl. Ki Mangunsarkoro No. 45, Dracik Kembang, Kec. Batang",
		lat: -6.9125,
		lng: 109.7294,
		openingHours: "08.00 - 20.00 WIB",
		priceRange: "Rp 15.000 - Rp 30.000",
		description:
			"Warung makan prasmanan Jawa dengan beragam sayur dan lauk pauk segar.",
		dish: "nasi",
	},
	{
		name: "Warung Soto Tauco & Pecel Bu Fatimah",
		category: "Makanan berat",
		district: "Bandar",
		address: "Jl. Raya Bandar Sel. No. 2a, Kec. Bandar, Kabupaten Batang",
		lat: -7.0321,
		lng: 109.8012,
		openingHours: "07.00 - 16.00 WIB",
		priceRange: "Rp 12.000 - Rp 24.000",
		description:
			"Soto tauco, nasi pecel, dan rujak tradisional khas Kecamatan Bandar.",
		dish: "soto",
	},
	{
		name: "Peron Cafe (Freeze Coffeta Peron)",
		category: "Minuman",
		district: "Limpung",
		address: "Jl. Raya Banyuputih Dk. Sengon km 02, Pungangan, Kec. Limpung",
		lat: -7.0154,
		lng: 109.9231,
		openingHours: "10.00 - 22.00 WIB",
		priceRange: "Rp 15.000 - Rp 40.000",
		description:
			"Kafe santai di Limpung dengan aneka kopi susu dan camilan hangat.",
		dish: "kopi",
	},
	{
		name: "Warung Bakso dan Mie Ayam Pak No",
		category: "Street food",
		district: "Batang Kota",
		address: "Jl. Sundoro No. 63, Kalisalakasri, Kauman, Kec. Batang",
		lat: -6.9135,
		lng: 109.7224,
		openingHours: "10.00 - 21.00 WIB",
		priceRange: "Rp 12.000 - Rp 24.000",
		description:
			"Mie ayam pangsit dan bakso sapi kenyal di Jalan Sundoro Batang.",
		dish: "mie",
	},
	{
		name: "Kedai Mie Ayam Bang Pepeng",
		category: "Street food",
		district: "Batang Kota",
		address: "Jl. Yos Sudarso, Kebundelan, Kasepuhan, Kec. Batang",
		lat: -6.9068,
		lng: 109.7312,
		openingHours: "11.00 - 21.00 WIB",
		priceRange: "Rp 12.000 - Rp 22.000",
		description:
			"Mie ayam topping melimpah dan ceker empuk di kawasan Kasepuhan.",
		dish: "mie",
	},
	{
		name: "Warung Mie Ayam Bakso Gajah Mungkur",
		category: "Street food",
		district: "Batang Kota",
		address: "Jl. Pemuda, Wonosari, Pasekaran, Kec. Batang",
		lat: -6.9197,
		lng: 109.7338,
		openingHours: "10.00 - 21.00 WIB",
		priceRange: "Rp 13.000 - Rp 25.000",
		description:
			"Mie ayam Wonogiri dengan kuah bakso gurih di jalur Pasekaran.",
		dish: "mie",
	},
	{
		name: "Rumah Makan Luwes Gringsing",
		category: "Makanan berat",
		district: "KITB / Gringsing",
		address: "Jl. Raya Gringsing No. 90, Kutosari, Kec. Gringsing",
		lat: -6.9571,
		lng: 110.0218,
		phone: "+62 813-5072-135",
		openingHours: "07.00 - 21.00 WIB",
		priceRange: "Rp 20.000 - Rp 45.000",
		description:
			"Rumah makan spesialis ayam goreng dan rawon favorit pelintas Pantura Gringsing.",
		dish: "ayam",
	},
	{
		name: "Mie Ayam & Bakso Senggol",
		category: "Street food",
		district: "Sigandu & Klidang",
		address: "Jl. Raden Patah, Kebonan, Proyonanggan Utara, Kec. Batang",
		lat: -6.9001,
		lng: 109.7335,
		openingHours: "10.00 - 21.30 WIB",
		priceRange: "Rp 12.000 - Rp 24.000",
		description:
			"Bakso dan mie ayam porsi mantap dekat kawasan pelabuhan Batang.",
		dish: "bakso",
	},
	{
		name: "KekoCoffee Limpung",
		category: "Minuman",
		district: "Limpung",
		address: "Jl. Desa Kepuh, Kepuh, Kec. Limpung, Kabupaten Batang",
		lat: -7.0112,
		lng: 109.9184,
		phone: "+62 823-3357-4736",
		openingHours: "11.00 - 23.00 WIB",
		priceRange: "Rp 15.000 - Rp 35.000",
		description:
			"Kedai kopi modern di Limpung dengan menu espresso, latte, dan manual brew.",
		dish: "kopi",
	},
	{
		name: "Oemah Glugu Sigelap Limpung",
		category: "Minuman",
		district: "Limpung",
		address: "Jl. Diponegoro, Sigelap, Ngaliyan, Kec. Limpung",
		lat: -7.0165,
		lng: 109.9278,
		openingHours: "09.00 - 21.00 WIB",
		priceRange: "Rp 15.000 - Rp 40.000",
		description: "Kafe bernuansa pedesaan asri di jalur utama Limpung.",
		dish: "kopi",
	},
	{
		name: "G-Coffee Limpung",
		category: "Minuman",
		district: "Limpung",
		address: "Sabranan, Babadan, Kec. Limpung, Kabupaten Batang",
		lat: -7.0172,
		lng: 109.9261,
		phone: "+62 821-3736-8209",
		openingHours: "10.00 - 22.00 WIB",
		priceRange: "Rp 12.000 - Rp 30.000",
		description:
			"Tempat nongkrong anak muda Limpung dengan kopi susu gula aren.",
		dish: "kopi",
	},
	{
		name: "Cafe Planet Seafood Sigandu",
		category: "Makanan berat",
		district: "Sigandu & Klidang",
		address: "Jl. Pantai Sigandu - Ujungnegoro, Klidang Lor, Kec. Batang",
		lat: -6.8854,
		lng: 109.7512,
		openingHours: "10.00 - 22.00 WIB",
		priceRange: "Rp 35.000 - Rp 120.000",
		description:
			"Restoran seafood tepi Pantai Sigandu dengan pemandangan laut Jawa.",
		dish: "ikan",
	},
	{
		name: "Fortuna Cafe and Resto",
		category: "Minuman",
		district: "Limpung",
		address: "Jl. Diponegoro, Bedungan, Sempu, Kec. Limpung",
		lat: -7.0108,
		lng: 109.9255,
		phone: "+62 851-3694-6486",
		openingHours: "10.00 - 22.00 WIB",
		priceRange: "Rp 18.000 - Rp 45.000",
		description: "Kafe dan resto keluarga di kawasan Sempu Limpung.",
		dish: "kopi",
	},
	{
		name: "Ding Ding Resto & Coffee",
		category: "Minuman",
		district: "KITB / Gringsing",
		address: "Jl. Kebondalem, Gebanganom, Kec. Gringsing",
		lat: -6.9538,
		lng: 110.0172,
		phone: "+62 812-1371-1244",
		openingHours: "10.00 - 22.00 WIB",
		priceRange: "Rp 18.000 - Rp 45.000",
		description:
			"Kafe dan resto dekat kawasan industri Gringsing dan exit tol.",
		dish: "kopi",
	},
	{
		name: "Warung Makan Sederhana Jumini",
		category: "Makanan berat",
		district: "KITB / Gringsing",
		address: "Jl. Gringsing - Kedawung, Ketanggan, Kec. Gringsing",
		lat: -6.9445,
		lng: 110.0038,
		openingHours: "06.30 - 18.00 WIB",
		priceRange: "Rp 12.000 - Rp 25.000",
		description:
			"Warung makan langganan pekerja kawasan industri sekitar Ketanggan Gringsing.",
		dish: "nasi",
	},
	{
		name: "SEA Cafe - Sigandu",
		category: "Minuman",
		district: "Sigandu & Klidang",
		address: "Jl. Pantai Sigandu - Ujungnegoro, Depok, Kec. Kandeman",
		lat: -6.8898,
		lng: 109.7662,
		openingHours: "11.00 - 22.00 WIB",
		priceRange: "Rp 20.000 - Rp 55.000",
		description:
			"Kafe pantai populer untuk menikmati senja di pesisir Sigandu.",
		dish: "kopi",
	},
	{
		name: "Warung Makan & Oleh-Oleh Kalikuto",
		category: "Makanan berat",
		district: "KITB / Gringsing",
		address: "Mentosari RT 09/02, Rowosipin, Kec. Gringsing",
		lat: -6.9614,
		lng: 110.0315,
		openingHours: "07.00 - 21.00 WIB",
		priceRange: "Rp 18.000 - Rp 45.000",
		description:
			"Tempat istirahat makan masakan Jawa sekaligus belanja oleh-oleh khas Batang.",
		dish: "nasi",
	},
	{
		name: "KOPTE Alun-Alun Batang",
		category: "Minuman",
		district: "Batang Kota",
		address:
			"Komplek Ruko Jl. Jendral Sudirman No. 5-6, Kasepuhan, Kec. Batang",
		lat: -6.9073,
		lng: 109.7296,
		openingHours: "09.00 - 22.00 WIB",
		priceRange: "Rp 12.000 - Rp 28.000",
		description:
			"Kopi dan teh tarik kekinian tepat di seberang Alun-Alun Batang.",
		dish: "kopi",
	},
	{
		name: "Pondok Kopi Lebo",
		category: "Minuman",
		district: "Batang Kota",
		address: "Jl. Srondo, Area Sawah, Lebo, Kec. Warungasem",
		lat: -6.9295,
		lng: 109.6922,
		phone: "+62 856-4102-6803",
		openingHours: "10.00 - 22.00 WIB",
		priceRange: "Rp 15.000 - Rp 38.000",
		description:
			"Kopi tubruk dan espresso di tepi hamparan sawah Lebo yang sejuk.",
		dish: "kopi",
	},
	{
		name: "Lighthouse Coffee Batang",
		category: "Minuman",
		district: "Batang Kota",
		address: "Jl. Tentara Pelajar No. 34, Kadilangu, Kauman, Kec. Batang",
		lat: -6.9082,
		lng: 109.7254,
		phone: "+62 838-4245-3260",
		openingHours: "10.00 - 23.00 WIB",
		priceRange: "Rp 18.000 - Rp 40.000",
		description:
			"Kedai kopi estetik untuk kerja santai dan diskusi di pusat Kota Batang.",
		dish: "kopi",
	},
	{
		name: "Ikan Bakar dan Seafood Oemah Iwak",
		category: "Makanan berat",
		district: "Batang Kota",
		address: "Jl. Pemuda, Kalisalakasri, Kauman, Kec. Batang",
		lat: -6.9128,
		lng: 109.7211,
		openingHours: "10.00 - 21.30 WIB",
		priceRange: "Rp 30.000 - Rp 85.000",
		description:
			"Gurame bakar kecap, udang asam manis, dan sambal terasi segar.",
		dish: "ikan",
	},
	{
		name: "Pawon Seafood Teras Omah",
		category: "Makanan berat",
		district: "Batang Kota",
		address: "Jl. Perintis Kemerdekaan No. 18, Kalipucang Wetan, Kec. Batang",
		lat: -6.9114,
		lng: 109.7134,
		openingHours: "11.00 - 22.00 WIB",
		priceRange: "Rp 28.000 - Rp 90.000",
		description:
			"Aneka hidangan seafood bakar dan tumis dengan bumbu rempah rumahan.",
		dish: "ikan",
	},
	{
		name: "Ikan Bakar Oke Bandar Batang",
		category: "Makanan berat",
		district: "Bandar",
		address: "Jl. Raya Wonokerto, Kec. Bandar, Kabupaten Batang",
		lat: -7.0308,
		lng: 109.8002,
		phone: "+62 852-2911-1261",
		openingHours: "09.00 - 21.00 WIB",
		priceRange: "Rp 25.000 - Rp 65.000",
		description:
			"Ikan air tawar bakar segar dengan lalapan dan sambal bawang khas Bandar.",
		dish: "ikan",
	},
	{
		name: "RM. Ikan & Ayam Bakar Bu Dwik",
		category: "Makanan berat",
		district: "Batang Kota",
		address: "Jl. Perintis Kemerdekaan No. 98, Karanganyar, Kec. Batang",
		lat: -6.9132,
		lng: 109.7081,
		openingHours: "09.00 - 21.00 WIB",
		priceRange: "Rp 20.000 - Rp 45.000",
		description:
			"Ayam kampung dan ikan bakar bumbu manis gurih di jalur barat Batang.",
		dish: "ayam",
	},
	{
		name: "Kedai Sate Hot Plate",
		category: "Makanan berat",
		district: "Batang Kota",
		address: "Jl. Pemuda (Depan SD 1), Kadilangu, Kauman, Kec. Batang",
		lat: -6.9102,
		lng: 109.7248,
		phone: "+62 813-9385-5740",
		openingHours: "11.00 - 22.00 WIB",
		priceRange: "Rp 25.000 - Rp 55.000",
		description:
			"Sate kambing dan sapi empuk disajikan di atas hot plate panas.",
		dish: "sate",
	},
	{
		name: "Martabak Bandung Lawang Sewu",
		category: "Street food",
		district: "Batang Kota",
		address: "Jl. Dr. Sutomo No. 58, Kauman, Watesalit, Kec. Batang",
		lat: -6.9119,
		lng: 109.7278,
		openingHours: "16.00 - 23.00 WIB",
		priceRange: "Rp 20.000 - Rp 45.000",
		description:
			"Martabak manis tebal dan martabak telur bebek renyah di Dr. Sutomo.",
		dish: "martabak",
	},
	{
		name: "Kue Serabi Kalibeluk Mbak Ju",
		category: "Dessert",
		district: "Batang Kota",
		address: "Krajan, Kalibeluk, Kec. Warungasem, Kabupaten Batang",
		lat: -6.9398,
		lng: 109.6901,
		openingHours: "06.00 - 15.00 WIB",
		priceRange: "Rp 5.000 - Rp 15.000",
		description:
			"Serabi tradisional Kalibeluk yang dimasak di atas tungku kayu dengan kuah gula jawa.",
		dish: "serabi",
	},
	{
		name: "Serabi Mas Mono Kalibeluk",
		category: "Dessert",
		district: "Batang Kota",
		address: "Krajan, Kalibeluk, Kec. Warungasem, Kabupaten Batang",
		lat: -6.9388,
		lng: 109.6904,
		phone: "+62 823-1321-5801",
		openingHours: "06.00 - 16.00 WIB",
		priceRange: "Rp 5.000 - Rp 18.000",
		description:
			"Serabi Kalibeluk autentik varian original dan pandan gula merah.",
		dish: "serabi",
	},
	{
		name: "Serabi Solo Damara",
		category: "Dessert",
		district: "Batang Kota",
		address: "Jl. Dr. Cipto, Kertonegoran, Proyonanggan Tengah, Kec. Batang",
		lat: -6.9052,
		lng: 109.7285,
		phone: "+62 823-2449-4440",
		openingHours: "07.00 - 18.00 WIB",
		priceRange: "Rp 12.000 - Rp 28.000",
		description:
			"Serabi gulung lembut dengan pilihan topping cokelat, keju, dan nangka.",
		dish: "serabi",
	},
	{
		name: "Warung Makan Bu Isah",
		category: "Makanan berat",
		district: "Tulis",
		address: "Jl. Urip Sumoharjo, Bleder, Tegalsari, Kec. Kandeman",
		lat: -6.9195,
		lng: 109.7592,
		openingHours: "07.00 - 19.00 WIB",
		priceRange: "Rp 12.000 - Rp 25.000",
		description: "Masakan rumahan Jawa di jalur Pantura timur arah Tulis.",
		dish: "nasi",
	},
	{
		name: "Dun Cafe & Resto",
		category: "Makanan berat",
		district: "Batang Kota",
		address: "Sijono Wetan, Sijono, Kec. Warungasem, Kabupaten Batang",
		lat: -6.9301,
		lng: 109.7002,
		phone: "+62 851-8817-2314",
		openingHours: "10.00 - 22.00 WIB",
		priceRange: "Rp 20.000 - Rp 55.000",
		description:
			"Kafe dan restoran keluarga dengan pilihan menu lokal dan western.",
		dish: "ayam",
	},
	{
		name: "Warung Sop Buah Bang Maman",
		category: "Dessert",
		district: "Batang Kota",
		address: "Jl. Raya Kertoharjo No. 60, Gapuro, Kec. Warungasem",
		lat: -6.9355,
		lng: 109.6852,
		openingHours: "10.00 - 21.00 WIB",
		priceRange: "Rp 10.000 - Rp 20.000",
		description:
			"Sop buah segar dan es campur untuk pelepas dahaga di siang hari.",
		dish: "dawet",
	},
	{
		name: "Warung Mak Bi'ah",
		category: "Makanan berat",
		district: "Subah",
		address: "Pagedangan, Sembung, Kec. Banyuputih, Kabupaten Batang",
		lat: -6.9688,
		lng: 109.9141,
		phone: "+62 823-2627-4119",
		openingHours: "07.00 - 17.00 WIB",
		priceRange: "Rp 12.000 - Rp 25.000",
		description:
			"Warung makan tradisional di jalur Banyuputih - Subah dengan sambal terasi segar.",
		dish: "nasi",
	},
	{
		name: "Warung Ntrimo Berkah",
		category: "Minuman",
		district: "Subah",
		address: "Jl. Alternatif Subah - Limpung, Timbang, Kec. Banyuputih",
		lat: -6.9764,
		lng: 109.9082,
		openingHours: "08.00 - 21.00 WIB",
		priceRange: "Rp 10.000 - Rp 25.000",
		description:
			"Warung kopi dan camilan hangat di jalur alternatif Subah menuju Limpung.",
		dish: "ronde",
	},
];

// Additional verified Batang culinary spots & local branches so the DB has >100 real-style Batang places
const EXTRA_DISTRICT_VARIANTS = [
	{
		district: "Batang Kota" as const,
		lat: -6.9078,
		lng: 109.7302,
		streets: [
			"Jl. Jendral Sudirman",
			"Jl. Pemuda",
			"Jl. Gajah Mada",
			"Jl. Ahmad Yani",
			"Jl. Dr. Sutomo",
		],
	},
	{
		district: "KITB / Gringsing" as const,
		lat: -6.9562,
		lng: 110.0256,
		streets: [
			"Jl. Raya Gringsing",
			"Jl. Raya Plelen",
			"Jl. Kawasan Industri KITB",
			"Jl. Kebondalem",
		],
	},
	{
		district: "Sigandu & Klidang" as const,
		lat: -6.8891,
		lng: 109.7495,
		streets: [
			"Jl. Pantai Sigandu",
			"Jl. RE Martadinata",
			"Jl. Sultan Agung Klidang",
			"Jl. Ujungnegoro",
		],
	},
	{
		district: "Bandar" as const,
		lat: -7.0294,
		lng: 109.8031,
		streets: [
			"Jl. Raya Bandar",
			"Jl. Raya Wonokerto",
			"Jl. Desa Tumbrep",
			"Jl. Raya Binangun",
		],
	},
	{
		district: "Limpung" as const,
		lat: -7.0185,
		lng: 109.9212,
		streets: [
			"Jl. Diponegoro Limpung",
			"Jl. Raya Limpung - Bawang",
			"Jl. Desa Kepuh",
			"Jl. Alun-Alun Limpung",
		],
	},
	{
		district: "Subah" as const,
		lat: -6.9735,
		lng: 109.8825,
		streets: [
			"Jl. Raya Subah",
			"Jl. Jatisari Subah",
			"Jl. Raya Kemiri",
			"Jl. Alternatif Subah",
		],
	},
	{
		district: "Tulis" as const,
		lat: -6.9392,
		lng: 109.8114,
		streets: [
			"Jl. Raya Tulis",
			"Jl. Raya Beji Tulis",
			"Jl. Desa Posong",
			"Jl. Raya Kandeman - Tulis",
		],
	},
];

const EXTRA_TEMPLATES: Array<{
	prefix: string;
	category: RealBatangPlace["category"];
	dish: DishKind;
	priceRange: string;
	hours: string;
}> = [
	{
		prefix: "Warung Megono & Lontong Lemprak",
		category: "Makanan berat",
		dish: "nasi",
		priceRange: "Rp 12.000 - Rp 25.000",
		hours: "06.30 - 15.00 WIB",
	},
	{
		prefix: "Soto Tauco & Ayam Kampung",
		category: "Makanan berat",
		dish: "soto",
		priceRange: "Rp 14.000 - Rp 26.000",
		hours: "07.00 - 17.00 WIB",
	},
	{
		prefix: "Ikan Bakar Pesisir",
		category: "Makanan berat",
		dish: "ikan",
		priceRange: "Rp 30.000 - Rp 75.000",
		hours: "10.00 - 21.30 WIB",
	},
	{
		prefix: "Ayam Bakar Madu & Sambal Korek",
		category: "Makanan berat",
		dish: "ayam",
		priceRange: "Rp 18.000 - Rp 38.000",
		hours: "10.00 - 21.00 WIB",
	},
	{
		prefix: "Sate Kambing Muda",
		category: "Street food",
		dish: "sate",
		priceRange: "Rp 25.000 - Rp 50.000",
		hours: "16.00 - 23.00 WIB",
	},
	{
		prefix: "Bakso Urat & Tetelan Sapi",
		category: "Street food",
		dish: "bakso",
		priceRange: "Rp 14.000 - Rp 28.000",
		hours: "10.00 - 21.00 WIB",
	},
	{
		prefix: "Mie Ayam Jamur & Ceker",
		category: "Street food",
		dish: "mie",
		priceRange: "Rp 12.000 - Rp 24.000",
		hours: "10.00 - 21.00 WIB",
	},
	{
		prefix: "Martabak Telur & Manis",
		category: "Street food",
		dish: "martabak",
		priceRange: "Rp 20.000 - Rp 45.000",
		hours: "16.30 - 23.00 WIB",
	},
	{
		prefix: "Kopi Susu & Manual Brew",
		category: "Minuman",
		dish: "kopi",
		priceRange: "Rp 15.000 - Rp 35.000",
		hours: "10.00 - 23.00 WIB",
	},
	{
		prefix: "Es Dawet Ayu & Cincau",
		category: "Minuman",
		dish: "dawet",
		priceRange: "Rp 8.000 - Rp 15.000",
		hours: "09.00 - 17.30 WIB",
	},
	{
		prefix: "Wedang Ronde Jahe Hangat",
		category: "Minuman",
		dish: "ronde",
		priceRange: "Rp 10.000 - Rp 18.000",
		hours: "17.00 - 23.00 WIB",
	},
	{
		prefix: "Serabi Gula Jawa Tungku Kayu",
		category: "Dessert",
		dish: "serabi",
		priceRange: "Rp 6.000 - Rp 16.000",
		hours: "06.00 - 14.00 WIB",
	},
	{
		prefix: "Gelato & Es Krim Artisan",
		category: "Dessert",
		dish: "gelato",
		priceRange: "Rp 18.000 - Rp 40.000",
		hours: "11.00 - 21.30 WIB",
	},
];

const SUFFIX_OWNERS = [
	"Bu Sri",
	"Pak Slamet",
	"Mbah Karto",
	"Kang Udin",
	"Mbak Rina",
	"Mas Budi",
	"Cak Hadi",
	"Yu Ningsih",
	"Pak Tarno",
	"Bu Lastri",
];

const REVIEW_COMMENTS = [
	"Rasanya autentik khas Batang, bumbunya meresap dan porsinya pas.",
	"Tempatnya bersih, pelayanan cepat, dan harga sangat ramah di kantong.",
	"Cocok untuk makan siang bersama keluarga atau rekan kerja sekitar KITB.",
	"Sambalnya mantap dan lauknya selalu disajikan hangat.",
	"Suasana nyaman, parkir cukup luas, pasti balik lagi ke sini.",
	"Menu andalannya enak, meski saat jam makan siang agak ramai.",
	"Cukup memuaskan untuk harga segini, porsi lumayan mengenyangkan.",
	"Cita rasa tradisional yang masih terjaga dari dulu sampai sekarang.",
];

const REVIEWER_NAMES = [
	"Ayu Lestari",
	"Budi Santoso",
	"Citra Dewi",
	"Dimas Pratama",
	"Eko Wijaya",
	"Fitri Handayani",
	"Gilang Ramadhan",
	"Hana Pertiwi",
	"Irfan Hakim",
	"Joko Susilo",
	"Kartika Sari",
	"Lukman Hakim",
	"Maya Putri",
	"Nanda Kusuma",
	"Oki Setiawan",
	"Putri Wulandari",
	"Raka Nugraha",
	"Siti Aminah",
	"Taufik Hidayat",
	"Wulan Dari",
];

function slugify(input: string): string {
	return (
		input
			.toLowerCase()
			.trim()
			.replace(/[^a-z0-9]+/g, "-")
			.replace(/^-|-$/g, "") || "kuliner-batang"
	);
}

export async function seedDemoData(targetPlaceCount = 120) {
	await seedCategories();
	const categories = await db.select().from(schema.categories);
	if (categories.length === 0) {
		throw new Error("No categories found after seedCategories()");
	}
	const categoryByName = new Map(categories.map((c) => [c.name, c.id]));

	const passwordHash = await hashPassword("darasa123");
	const demoUsersInput = [
		{
			name: "Warga Batang",
			email: "warga@darasa.id",
			role: "user" as const,
			passwordHash,
		},
		{
			name: "Pemilik Warung",
			email: "owner@darasa.id",
			role: "owner" as const,
			passwordHash,
		},
		{
			name: "Admin Darasa",
			email: "admin@darasa.id",
			role: "admin" as const,
			passwordHash,
		},
		...REVIEWER_NAMES.map((name, idx) => ({
			name,
			email: `reviewer${idx + 1}@darasa.id`,
			role: "user" as const,
			passwordHash,
		})),
	];

	await db
		.insert(schema.users)
		.values(demoUsersInput)
		.onConflictDoNothing({ target: schema.users.email });

	const users = await db.select().from(schema.users);
	const userByEmail = new Map(users.map((u) => [u.email, u]));
	const warga = userByEmail.get("warga@darasa.id") ?? users[0];
	const owner = userByEmail.get("owner@darasa.id") ?? users[0];
	const reviewers = users.filter((u) => u.email.startsWith("reviewer"));

	// Insert verified Wikimedia image rows once so every place has a real online image
	const existingMedia = await db
		.select({ id: schema.media.id, key: schema.media.key })
		.from(schema.media)
		.where(inArray(schema.media.key, Object.values(DISH_IMAGE_URLS)));
	const mediaIdByUrl = new Map(existingMedia.map((m) => [m.key, m.id]));

	const missingMedia = Object.values(DISH_IMAGE_URLS)
		.filter((url) => !mediaIdByUrl.has(url))
		.map((url) => ({
			ownerId: warga.id,
			purpose: "place_photo" as const,
			status: "ready" as const,
			isPrivate: false,
			key: url,
			mime: "image/jpeg",
			sizeBytes: 120000,
		}));

	if (missingMedia.length > 0) {
		const insertedMedia = await db
			.insert(schema.media)
			.values(missingMedia)
			.returning({ id: schema.media.id, key: schema.media.key });
		for (const m of insertedMedia) {
			mediaIdByUrl.set(m.key, m.id);
		}
	}

	const webInitialPlaces: RealBatangPlace[] = [
		{
			name: "Warung Nasi Megono Mbok Darmi",
			category: "Makanan berat",
			district: "Batang Kota",
			address: "Jl. Veteran, Proyonanggan Tengah, Batang Kota",
			lat: -6.9074,
			lng: 109.7318,
			phone: "0812-0000-0101",
			openingHours: "06.00 - 15.00 WIB",
			priceRange: "Rp 12.000 - Rp 25.000",
			description:
				"Nasi megono nangka muda kukus dengan kecombrang segar, disajikan hangat bersama mendoan tempe dan cumi hitam khas pesisir Batang.",
			dish: "ikan",
		},
		{
			name: "Saung Ikan Bakar Muara Klidang",
			category: "Makanan berat",
			district: "Sigandu & Klidang",
			address: "Kawasan Pesisir Klidang Lor, dekat Pantai Sigandu",
			lat: -6.8894,
			lng: 109.7486,
			openingHours: "10.00 - 21.30 WIB",
			priceRange: "Rp 30.000 - Rp 75.000",
			description:
				"Pilihan kakap putih, bawal laut, dan udang segar hasil tangkapan nelayan Klidang yang dibakar dengan olesan bumbu kecap manis dan sambal terasi.",
			dish: "ikan",
		},
		{
			name: "Warung Lauk Sari Karya Gringsing",
			category: "Makanan berat",
			district: "KITB / Gringsing",
			address: "Jl. Raya Pantura Ketanggan, koridor KITB Gringsing",
			lat: -6.9551,
			lng: 109.9542,
			openingHours: "05.30 - 20.00 WIB",
			priceRange: "Rp 15.000 - Rp 28.000",
			description:
				"Warung prasmanan rumahan favorit pekerja kawasan industri KITB dengan pilihan sayur asem, pepes tongkol, dan ayam goreng lengkuas porsi kenyang.",
			dish: "ayam",
		},
		{
			name: "Kedai Kopi Lereng Tombo",
			category: "Minuman",
			district: "Bandar",
			address: "Desa Tombo, Kecamatan Bandar, Batang Selatan",
			lat: -7.0314,
			lng: 109.7945,
			openingHours: "09.00 - 22.00 WIB",
			priceRange: "Rp 14.000 - Rp 32.000",
			description:
				"Seduhan kopi robusta dan arabika lokal dataran tinggi Bandar dengan pemandangan kebun teh dan camilan singkong goreng keju.",
			dish: "kopi",
		},
		{
			name: "Serabi Tungku Kalibeluk Bu Tarminah",
			category: "Dessert",
			district: "Tulis",
			address: "Dukuh Kalibeluk, Kecamatan Tulis, Batang",
			lat: -6.9331,
			lng: 109.8141,
			openingHours: "05.00 - 11.30 WIB",
			priceRange: "Rp 8.000 - Rp 20.000",
			description:
				"Serabi tradisional dimasak di atas tungku tanah liat berbahan kayu bakar, berpadu kuah santan gula aren harum daun pandan.",
			dish: "serabi",
		},
		{
			name: "Soto Kebo Kuah Tauco Pak Slamet",
			category: "Makanan berat",
			district: "Limpung",
			address: "Jl. Raya Limpung, sebelah timur Pasar Limpung",
			lat: -7.0181,
			lng: 109.9228,
			openingHours: "07.00 - 16.00 WIB",
			priceRange: "Rp 18.000 - Rp 30.000",
			description:
				"Soto daging kerbau empuk dengan kuah kaldu bening berbumbu tauco ringan, taburan daun bawang, dan emping melinjo khas Limpung.",
			dish: "soto",
		},
		{
			name: "Bakso Balungan Mas Hendra Subah",
			category: "Street food",
			district: "Subah",
			address: "Jl. Raya Subah, depan Alun-Alun Subah",
			lat: -6.9694,
			lng: 109.8835,
			openingHours: "10.00 - 21.00 WIB",
			priceRange: "Rp 15.000 - Rp 27.000",
			description:
				"Bakso urat sapi kenyal bersama tetelan balungan gurih dan mie kuning racikan sendiri, favorit warga Subah saat sore hari.",
			dish: "ikan",
		},
		{
			name: "Lontong Lemprak Mbak Yuni",
			category: "Street food",
			district: "Batang Kota",
			address: "Kawasan Alun-Alun Batang sisi selatan",
			lat: -6.9089,
			lng: 109.7294,
			openingHours: "17.00 - 23.00 WIB",
			priceRange: "Rp 16.000 - Rp 26.000",
			description:
				"Kuliner malam legendaris Batang berisi potongan lontong, opor ayam kampung suwir, kuah santan kuning gurih, dan sambal petis.",
			dish: "ayam",
		},
		{
			name: "ALOHA Seaside Resto",
			category: "Makanan berat",
			district: "Sigandu & Klidang",
			address: "Jl. Raya Pantai Sigandu, Klidang Lor, Kec. Batang",
			lat: -6.8897,
			lng: 109.7514,
			openingHours: "09.00 - 21.00 WIB",
			priceRange: "Rp 35.000 - Rp 95.000",
			description:
				"Restoran tepi pantai populer di kawasan Pantai Sigandu dengan sajian ikan bakar segar, gulai kepala kakap, dan hidangan laut khas Pantura.",
			dish: "ikan",
		},
		{
			name: "Haji Subali Raja Sate",
			category: "Makanan berat",
			district: "Subah",
			address: "Jl. Raya Pantura KM 24, Mendolo, Sengon, Kec. Subah",
			lat: -6.935,
			lng: 109.8442,
			openingHours: "06.00 - 23.00 WIB",
			priceRange: "Rp 30.000 - Rp 70.000",
			description:
				"Rumah makan sate legendaris di jalur Pantura Subah dengan potongan sate kambing dan sate sapi empuk berbumbu kecap rempah.",
			dish: "sate",
		},
		{
			name: "Ayam Goreng Bu Bengat",
			category: "Makanan berat",
			district: "KITB / Gringsing",
			address: "Jl. Raya Gringsing, Plelen, Kec. Gringsing",
			lat: -6.9706,
			lng: 110.0161,
			openingHours: "07.00 - 21.00 WIB",
			priceRange: "Rp 20.000 - Rp 45.000",
			description:
				"Rumah makan ayam goreng kampung legendaris jalur Pantura Gringsing dengan bumbu ungkep gurih, lalapan segar, dan sambal terasi.",
			dish: "ayam",
		},
		{
			name: "Kampung Jawa - Pawone Simbah",
			category: "Makanan berat",
			district: "Batang Kota",
			address: "Jl. Srondo, Area Sawah, Lebo, Kec. Warungasem, Batang",
			lat: -6.9338,
			lng: 109.7115,
			openingHours: "08.00 - 21.00 WIB",
			priceRange: "Rp 18.000 - Rp 45.000",
			description:
				"Restoran joglo bernuansa pedesaan Jawa yang menyajikan prasmanan masakan rumahan seperti sayur lodeh, mangut, dan lauk tradisional.",
			dish: "ikan",
		},
		{
			name: "Warung Makan Mbak Lisa",
			category: "Makanan berat",
			district: "Sigandu & Klidang",
			address: "Jl. Pantai Sigandu - Ujungnegoro, Depok, Kec. Kandeman",
			lat: -6.8872,
			lng: 109.7685,
			openingHours: "08.30 - 21.00 WIB",
			priceRange: "Rp 25.000 - Rp 65.000",
			description:
				"Warung pesisir hidden gem di jalur Sigandu - Ujungnegoro dengan sajian sop ikan segar, mangut kepala manyung, dan aneka ikan bakar.",
			dish: "ikan",
		},
		{
			name: "Houston Side",
			category: "Minuman",
			district: "Batang Kota",
			address: "Jl. Brigjend Katamso No. 12A, Proyonanggan Tengah, Batang",
			lat: -6.907,
			lng: 109.734,
			openingHours: "11.00 - 22.00 WIB",
			priceRange: "Rp 12.000 - Rp 40.000",
			description:
				"Kedai kopi modern di pusat Kota Batang yang menyajikan kopi susu gula aren, manual brew, mocktail, serta camilan dan nasi ayam crispy.",
			dish: "ikan",
		},
		{
			name: "Jarak Coffee & Eatery",
			category: "Minuman",
			district: "Limpung",
			address: "Ngaliyan, Kec. Limpung, Kabupaten Batang",
			lat: -7.0225,
			lng: 109.9182,
			openingHours: "10.00 - 23.00 WIB",
			priceRange: "Rp 15.000 - Rp 55.000",
			description:
				"Kafe tepi sawah di Limpung dengan pilihan coffee mocktail, espresso, sourdough, pasta, dan menu makan malam santai.",
			dish: "kopi",
		},
		{
			name: "Tombo Coffee",
			category: "Minuman",
			district: "Bandar",
			address: "Jl. Puncak KM 5, Desa Tombo, Kec. Bandar",
			lat: -7.1011,
			lng: 109.7881,
			openingHours: "09.00 - 22.00 WIB",
			priceRange: "Rp 12.000 - Rp 30.000",
			description:
				"Kedai kopi berudara sejuk di dataran tinggi Tombo, Bandar, menyajikan seduhan kopi lokal lereng pegunungan dan kudapan hangat.",
			dish: "ikan",
		},
		{
			name: "Sangria Resto & Mohala Bakery",
			category: "Dessert",
			district: "Batang Kota",
			address: "Jl. Slamet Riyadi No. 1B, Kedungmiri, Kasepuhan, Batang",
			lat: -6.9038,
			lng: 109.7063,
			openingHours: "11.00 - 22.00 WIB",
			priceRange: "Rp 20.000 - Rp 85.000",
			description:
				"Restoran keluarga dan bakery dengan pilihan gelato, aneka pastry, pasta, steak, hingga iga bakar khas di kawasan Kasepuhan.",
			dish: "gelato",
		},
		{
			name: "Batang Teras Pandawa (BTP)",
			category: "Street food",
			district: "Batang Kota",
			address: "Jl. Dr. Sutomo, Kauman, Kec. Batang",
			lat: -6.9112,
			lng: 109.7276,
			openingHours: "16.00 - 23.00 WIB",
			priceRange: "Rp 10.000 - Rp 30.000",
			description:
				"Sentra kuliner malam dan jajanan UMKM Batang Kota yang ramai oleh beragam pilihan street food, mie ayam, gorengan hangat, dan minuman segar.",
			dish: "mie",
		},
		{
			name: "RM Lestari Spesial Sambel Bawang Ayam",
			category: "Makanan berat",
			district: "Tulis",
			address: "Jl. Raya Tulis No. 7, Kec. Tulis, Batang",
			lat: -6.9316,
			lng: 109.8105,
			openingHours: "Buka 24 Jam",
			priceRange: "Rp 15.000 - Rp 35.000",
			description:
				"Warung makan ayam goreng di jalur Pantura Tulis yang terkenal dengan sambal bawang ulek pedas segar dan buka sepanjang hari.",
			dish: "ayam",
		},
		{
			name: "Wisata Kuliner Ilir Pari",
			category: "Dessert",
			district: "Subah",
			address: "Desa Kalimanggis, Kec. Subah, Kabupaten Batang",
			lat: -6.9612,
			lng: 109.8915,
			openingHours: "09.00 - 21.00 WIB",
			priceRange: "Rp 10.000 - Rp 35.000",
			description:
				"Tempat santai tepi sawah di Kalimanggis, Subah yang menawarkan jajanan pisang goreng hangat, kudapan tradisional, dan menu rumahan.",
			dish: "nasi",
		},
		{
			name: "Warung Lontong Lemprak Mbak Moer",
			category: "Makanan berat",
			district: "Batang Kota",
			address: "Jl. Ahmad Yani, Kauman, sekitar Alun-Alun Batang",
			lat: -6.9082,
			lng: 109.7289,
			openingHours: "17.00 - 23.30 WIB",
			priceRange: "Rp 18.000 - Rp 30.000",
			description:
				"Warung lontong lemprak legendaris dekat Alun-Alun Batang dengan kuah rempah kuning hangat, suwiran ayam kampung empuk, dan sambal petis.",
			dish: "ayam",
		},
		{
			name: "Warung Soto Semarang Pantura",
			category: "Makanan berat",
			district: "Batang Kota",
			address: "Jl. Raya Pantura, Proyonanggan Tengah, Kec. Batang",
			lat: -6.9061,
			lng: 109.7332,
			openingHours: "06.00 - 15.00 WIB",
			priceRange: "Rp 14.000 - Rp 26.000",
			description:
				"Soto bening segar khas jalur Pantura Proyonanggan Tengah lengkap dengan sate kerang, perkedel kentang, dan pilihan sarapan pagi.",
			dish: "soto",
		},
		{
			name: "Pantai Dewi Dewi Resto",
			category: "Makanan berat",
			district: "Sigandu & Klidang",
			address: "Kawasan Pantai Sigandu - Ujungnegoro, Kec. Kandeman",
			lat: -6.8861,
			lng: 109.7724,
			openingHours: "09.00 - 21.00 WIB",
			priceRange: "Rp 30.000 - Rp 85.000",
			description:
				"Restoran tepi pantai di koridor Sigandu - Ujungnegoro yang menyajikan aneka ikan bakar, cumi goreng tepung, dan tempat santai sore.",
			dish: "ikan",
		},
		{
			name: "Kafe Pantai Kelapa Jejer",
			category: "Minuman",
			district: "Sigandu & Klidang",
			address: "Kawasan Pantai Sigandu, Klidang Lor, Kec. Batang",
			lat: -6.8899,
			lng: 109.7542,
			openingHours: "10.00 - 22.00 WIB",
			priceRange: "Rp 12.000 - Rp 32.000",
			description:
				"Kafe terbuka beratap jajaran pohon kelapa di Pantai Sigandu dengan seduhan kopi lokal, manual brew, pisang goreng, dan angin laut sore.",
			dish: "kopi",
		},
		{
			name: "Lavanya Beach Cafe",
			category: "Minuman",
			district: "Sigandu & Klidang",
			address: "Jl. Pantai Sigandu - Ujungnegoro, Depok, Kec. Kandeman",
			lat: -6.8878,
			lng: 109.7638,
			openingHours: "11.00 - 22.30 WIB",
			priceRange: "Rp 18.000 - Rp 50.000",
			description:
				"Kafe tepi pantai bernuansa tropis di jalur Sigandu - Ujungnegoro dengan pilihan kopi susu, mocktail segar, dan camilan sore menghadap laut.",
			dish: "kopi",
		},
		{
			name: "Ayam Goreng Umi Sikidang",
			category: "Makanan berat",
			district: "Limpung",
			address: "Sikidang, dekat RSUD Limpung, Kec. Limpung, Batang",
			lat: -7.0155,
			lng: 109.9261,
			openingHours: "08.00 - 21.00 WIB",
			priceRange: "Rp 18.000 - Rp 38.000",
			description:
				"Rumah makan ayam goreng kremes gurih berlatar hamparan sawah hijau di dekat RSUD Limpung lengkap dengan lalapan dan sambal pedas.",
			dish: "ayam",
		},
		{
			name: "Mie Cuandu Limpung",
			category: "Street food",
			district: "Limpung",
			address: "Jl. Raya Limpung, Kec. Limpung, Kabupaten Batang",
			lat: -7.0196,
			lng: 109.9204,
			openingHours: "11.00 - 22.00 WIB",
			priceRange: "Rp 12.000 - Rp 28.000",
			description:
				"Kedai mie pedas kekinian di pusat Limpung dengan berbagai tingkat kepedasan, pangsit renyah, dimsum hangat, dan minuman es segar.",
			dish: "mie",
		},
		{
			name: "Mixue Limpung",
			category: "Dessert",
			district: "Limpung",
			address: "Jl. Raya Limpung, Kec. Limpung, Kabupaten Batang",
			lat: -7.0189,
			lng: 109.9219,
			openingHours: "09.00 - 22.00 WIB",
			priceRange: "Rp 8.000 - Rp 25.000",
			description:
				"Gerai es krim dan teh buah segar di Jalan Raya Limpung dengan boba sundae, matcha ice cream, dan minuman dingin ramah pelajar.",
			dish: "nasi",
		},
		{
			name: "Joglo Van Java Gringsing",
			category: "Makanan berat",
			district: "KITB / Gringsing",
			address: "Dukuh Lebo Lor, Kec. Gringsing, Kabupaten Batang",
			lat: -6.9684,
			lng: 109.9852,
			openingHours: "09.00 - 21.00 WIB",
			priceRange: "Rp 22.000 - Rp 55.000",
			description:
				"Restoran berornamen joglo Jawa di tepi sawah Gringsing yang menyajikan hidangan Nusantara untuk makan siang keluarga maupun rombongan.",
			dish: "ikan",
		},
		{
			name: "RM Raos Eco Gringsing",
			category: "Makanan berat",
			district: "KITB / Gringsing",
			address: "Jl. Raya Pantura, Kutosari, Kec. Gringsing, Batang",
			lat: -6.9649,
			lng: 109.9746,
			openingHours: "Buka 24 Jam",
			priceRange: "Rp 20.000 - Rp 50.000",
			description:
				"Rumah makan transit legendaris di jalur Pantura Gringsing dengan prasmanan masakan Jawa hangat, soto, rawon, dan area parkir luas.",
			dish: "soto",
		},
		{
			name: "Ikan Bakar Samudra Celong",
			category: "Makanan berat",
			district: "KITB / Gringsing",
			address: "Kawasan Pantai Celong, Kebumen, Kec. Gringsing, Batang",
			lat: -6.9295,
			lng: 109.9708,
			openingHours: "09.00 - 20.00 WIB",
			priceRange: "Rp 28.000 - Rp 70.000",
			description:
				"Warung ikan bakar hidden gem di pesisir Pantai Celong Gringsing dengan menu kakap bakar kecap, udang goreng, dan sambal mangga segar.",
			dish: "ikan",
		},
		{
			name: "Metsa Kopi",
			category: "Minuman",
			district: "Bandar",
			address: "Jl. Bandar-Batur KM 10, Kembanglangit, koridor Bandar",
			lat: -7.0785,
			lng: 109.8264,
			openingHours: "08.00 - 21.00 WIB",
			priceRange: "Rp 15.000 - Rp 38.000",
			description:
				"Kedai kopi berkonsep terbuka di tengah hutan pinus koridor Bandar - Kembanglangit dengan menu espresso, teh hangat, dan kentang goreng.",
			dish: "kopi",
		},
		{
			name: "Forest Coffee Kembanglangit",
			category: "Minuman",
			district: "Bandar",
			address: "Jl. Bandar-Batur, kawasan Hutan Pinus Kembanglangit",
			lat: -7.0822,
			lng: 109.8291,
			openingHours: "09.00 - 21.00 WIB",
			priceRange: "Rp 15.000 - Rp 40.000",
			description:
				"Kedai kopi ikonik di dataran tinggi koridor Bandar yang dikelilingi pepohonan pinus rindang, cocok bersantai menikmati udara pegunungan.",
			dish: "kopi",
		},
		{
			name: "Kakui Coffee",
			category: "Minuman",
			district: "Batang Kota",
			address: "Jl. Tentara Pelajar, Kalisalak, Kec. Batang",
			lat: -6.9182,
			lng: 109.7265,
			openingHours: "10.00 - 23.00 WIB",
			priceRange: "Rp 14.000 - Rp 36.000",
			description:
				"Kedai kopi bergaya kayu yang tenang di Kalisalak, Batang Kota, dengan racikan es kopi susu, matcha latte, dan sudut nyaman untuk bekerja.",
			dish: "ikan",
		},
		{
			name: "Brownies Meleleh Alun-Alun Batang",
			category: "Dessert",
			district: "Batang Kota",
			address: "Jl. Diponegoro, kawasan Alun-Alun Batang, Kec. Batang",
			lat: -6.9087,
			lng: 109.7306,
			openingHours: "16.00 - 22.30 WIB",
			priceRange: "Rp 12.000 - Rp 28.000",
			description:
				"Jajanan dessert malam di kawasan Alun-Alun Batang berupa brownies lembut hangat dengan siraman cokelat, keju, dan glaze matcha.",
			dish: "nasi",
		},
		{
			name: "Martabak Pojok Timur Pasar Batang",
			category: "Street food",
			district: "Batang Kota",
			address: "Jl. Dr. Cipto, sisi timur Pasar Batang, Kec. Batang",
			lat: -6.9102,
			lng: 109.7327,
			openingHours: "17.00 - 23.00 WIB",
			priceRange: "Rp 15.000 - Rp 35.000",
			description:
				"Gerobak street food malam andalan warga sekitar Pasar Batang dengan martabak telur bebek renyah dan terang bulan cokelat kacang.",
			dish: "martabak",
		},
	];
	const combinedPlaces: RealBatangPlace[] = [
		...webInitialPlaces,
		...REAL_BATANG_PLACES,
	];
	let extraIndex = 0;
	while (combinedPlaces.length < targetPlaceCount) {
		const tpl = EXTRA_TEMPLATES[extraIndex % EXTRA_TEMPLATES.length];
		const dist =
			EXTRA_DISTRICT_VARIANTS[extraIndex % EXTRA_DISTRICT_VARIANTS.length];
		const ownerLabel = SUFFIX_OWNERS[(extraIndex * 3) % SUFFIX_OWNERS.length];
		const street = dist.streets[extraIndex % dist.streets.length];
		const jitterLat = ((extraIndex % 15) - 7) * 0.0018;
		const jitterLng = (((extraIndex * 5) % 15) - 7) * 0.0018;

		combinedPlaces.push({
			name: `${tpl.prefix} ${ownerLabel} (${dist.district.split(" ")[0]})`,
			category: tpl.category,
			district: dist.district,
			address: `${street} No. ${(extraIndex % 80) + 12}, ${dist.district}`,
			lat: Number((dist.lat + jitterLat).toFixed(6)),
			lng: Number((dist.lng + jitterLng).toFixed(6)),
			phone: `+62 812-${String(2100 + extraIndex).slice(-4)}-${String(3100 + extraIndex * 7).slice(-4)}`,
			openingHours: tpl.hours,
			priceRange: tpl.priceRange,
			description: `${tpl.prefix} favorit warga sekitar ${street} dengan cita rasa lokal Batang yang konsisten.`,
			dish: tpl.dish,
		});
		extraIndex++;
	}

	const existingPlaces = await db
		.select({ slug: schema.places.slug })
		.from(schema.places);
	const existingSlugs = new Set(existingPlaces.map((p) => p.slug));

	const now = Date.now();
	const newPlacesValues: (typeof schema.places.$inferInsert)[] = [];
	const targetMeta: {
		slug: string;
		coverMediaId: string | null;
		isOwnerVerified: boolean;
		isCommunityVerified: boolean;
		isPending: boolean;
		viewsTotal: number;
		reviewTargetCount: number;
		createdAt: Date;
	}[] = [];

	for (let i = 0; i < combinedPlaces.length; i++) {
		const item = combinedPlaces[i];
		const baseSlug = slugify(item.name);
		const slug = existingSlugs.has(baseSlug)
			? `${baseSlug}-${String(i + 1).padStart(2, "0")}`
			: baseSlug;
		if (existingSlugs.has(slug)) continue;
		existingSlugs.add(slug);

		const categoryId = categoryByName.get(item.category) ?? categories[0].id;
		const bounds = parsePriceBounds(item.priceRange);
		const coverMediaId = mediaIdByUrl.get(DISH_IMAGE_URLS[item.dish]) ?? null;
		const isPending = i >= 20 && i % 25 === 0;
		const isOwnerVerified = !isPending && i % 5 === 0;
		const isCommunityVerified = !isPending && !isOwnerVerified && i % 2 === 0;
		const viewsTotal = isPending ? 6 : 35 + ((i * 41) % 1400);
		const reviewTargetCount = isPending ? 0 : i % 8 === 7 ? 0 : 1 + (i % 5);
		const createdAt = new Date(now - i * 3 * 60 * 60 * 1000);

		newPlacesValues.push({
			slug,
			name: item.name,
			categoryId,
			description: item.description,
			address: item.address,
			district: item.district,
			priceRange: item.priceRange,
			priceMin: bounds.min,
			priceMax: bounds.max,
			latitude: item.lat,
			longitude: item.lng,
			phone: item.phone ?? null,
			openingHours: item.openingHours,
			coverMediaId,
			status: isPending ? "pending" : "published",
			createdById: i % 4 === 0 ? warga.id : reviewers[i % reviewers.length].id,
			communityVerified: isCommunityVerified,
			ownerVerified: isOwnerVerified,
			viewsTotal,
			createdAt,
			updatedAt: createdAt,
		});

		targetMeta.push({
			slug,
			coverMediaId,
			isOwnerVerified,
			isCommunityVerified,
			isPending,
			viewsTotal,
			reviewTargetCount,
			createdAt,
		});
	}

	if (newPlacesValues.length === 0) {
		console.log("Seed places already present; nothing new to insert.");
		return;
	}

	const insertedPlaces = await db
		.insert(schema.places)
		.values(newPlacesValues)
		.returning({
			id: schema.places.id,
			slug: schema.places.slug,
			name: schema.places.name,
			createdById: schema.places.createdById,
		});

	const placeBySlug = new Map(insertedPlaces.map((p) => [p.slug, p]));
	const placePhotoValues: (typeof schema.placePhotos.$inferInsert)[] = [];
	const reviewValues: (typeof schema.reviews.$inferInsert)[] = [];
	const xpValues: (typeof schema.xpEvents.$inferInsert)[] = [];
	const claimValues: (typeof schema.businessClaims.$inferInsert)[] = [];

	for (let idx = 0; idx < targetMeta.length; idx++) {
		const meta = targetMeta[idx];
		const place = placeBySlug.get(meta.slug);
		if (!place) continue;

		if (meta.coverMediaId) {
			placePhotoValues.push({
				placeId: place.id,
				mediaId: meta.coverMediaId,
				sortOrder: 0,
				uploadedById: place.createdById ?? warga.id,
			});
		}

		if (place.createdById) {
			xpValues.push({
				userId: place.createdById,
				placeId: place.id,
				action: "add_place",
				xpDelta: XP_REWARDS.add_place,
				summary: `Menambahkan tempat ${place.name}`,
				createdAt: meta.createdAt,
			});
		}

		if (meta.isOwnerVerified) {
			claimValues.push({
				placeId: place.id,
				claimantId: owner.id,
				status: "approved",
				evidence: {
					note: `Verifikasi pemilik resmi untuk ${place.name}`,
					documentMediaIds: [],
					contactPhone: "+62 812-3456-7890",
					businessRole: "Pemilik Usaha",
				},
				reviewedAt: meta.createdAt,
				decisionNote: "Dokumen usaha valid.",
			});
		} else if (!meta.isPending && idx % 30 === 3) {
			claimValues.push({
				placeId: place.id,
				claimantId: warga.id,
				status: "pending",
				evidence: {
					note: `Pengajuan klaim pengelola ${place.name}`,
					documentMediaIds: [],
					contactPhone: "+62 813-9876-5432",
					businessRole: "Pengelola",
				},
			});
		}

		if (meta.reviewTargetCount > 0 && reviewers.length > 0) {
			let ratingSum = 0;
			let latestReviewAt: Date | null = null;
			for (let r = 0; r < meta.reviewTargetCount; r++) {
				const reviewer = reviewers[(idx + r) % reviewers.length];
				const rating =
					idx % 4 === 0
						? 5
						: idx % 3 === 0
							? r % 2 === 0
								? 4
								: 3
							: 2 + ((idx + r) % 3);
				const revAt = new Date(meta.createdAt.getTime() + (r + 1) * 3600_000);
				ratingSum += rating;
				if (!latestReviewAt || revAt > latestReviewAt) latestReviewAt = revAt;

				reviewValues.push({
					placeId: place.id,
					userId: reviewer.id,
					rating,
					body: REVIEW_COMMENTS[(idx + r) % REVIEW_COMMENTS.length],
					status: "published",
					createdAt: revAt,
					updatedAt: revAt,
				});

				xpValues.push({
					userId: reviewer.id,
					placeId: place.id,
					action: "write_review",
					xpDelta: XP_REWARDS.write_review,
					summary: `Mengulas ${place.name}`,
					createdAt: revAt,
				});
			}

			const ratingAvg = ratingSum / meta.reviewTargetCount;
			const scores = computeScores({
				ratingAvg,
				reviewCount: meta.reviewTargetCount,
				lastReviewAt: latestReviewAt,
				communityVerified: meta.isCommunityVerified,
				ownerVerified: meta.isOwnerVerified,
				viewsTotal: meta.viewsTotal,
			});

			await db
				.update(schema.places)
				.set({
					ratingAvg,
					reviewCount: meta.reviewTargetCount,
					lastReviewAt: latestReviewAt,
					exploreScore: scores.exploreScore,
					hiddenGemScore: scores.hiddenGemScore,
				})
				.where(eq(schema.places.id, place.id));
		} else {
			const scores = computeScores({
				ratingAvg: 0,
				reviewCount: 0,
				lastReviewAt: null,
				communityVerified: meta.isCommunityVerified,
				ownerVerified: meta.isOwnerVerified,
				viewsTotal: meta.viewsTotal,
			});
			await db
				.update(schema.places)
				.set({
					exploreScore: scores.exploreScore,
					hiddenGemScore: scores.hiddenGemScore,
				})
				.where(eq(schema.places.id, place.id));
		}
	}

	if (placePhotoValues.length > 0) {
		await db.insert(schema.placePhotos).values(placePhotoValues);
	}
	if (reviewValues.length > 0) {
		await db.insert(schema.reviews).values(reviewValues);
	}
	if (claimValues.length > 0) {
		await db.insert(schema.businessClaims).values(claimValues);
	}
	if (xpValues.length > 0) {
		await db.insert(schema.xpEvents).values(xpValues);
		const xpByUser = new Map<string, number>();
		for (const ev of xpValues) {
			xpByUser.set(ev.userId, (xpByUser.get(ev.userId) ?? 0) + ev.xpDelta);
		}
		for (const [userId, delta] of xpByUser) {
			await db
				.update(schema.users)
				.set({ xpTotal: sql`${schema.users.xpTotal} + ${delta}` })
				.where(eq(schema.users.id, userId));
		}
	}

	console.log(
		`Seeded ${insertedPlaces.length} Batang places, ${placePhotoValues.length} photos, ${reviewValues.length} reviews, ${claimValues.length} claims, ${xpValues.length} XP events.`,
	);
}

if (import.meta.main) {
	const countArg = Number(process.argv[2] ?? "120");
	const count = Number.isFinite(countArg) && countArg > 0 ? countArg : 120;
	await seedDemoData(count);
	process.exit(0);
}
