/// <reference path="../../definitions.d.ts" />
// @ts-check

var HousePlacementCategories = [
	{
		catID: 1,
		name: "Classic Houses",
		minEra: "t2a",
		entries: [
			{ houseID: 1, multiID: 0x4068, name: "Small brick house", storage: 425, lockdowns: 212, legacyLockdowns: 425, legacySecures: 3, cost: 43800, Era: "t2a" },
			{ houseID: 2, multiID: 0x4064, name: "Stone and plaster house",  storage: 425, lockdowns: 212, legacyLockdowns: 425, legacySecures: 3, cost: 43800, Era: "t2a" },
			{ houseID: 3, multiID: 0x4066, name: "Field stone house",  storage: 425, lockdowns: 212, legacyLockdowns: 425, legacySecures: 3, cost: 43800, Era: "t2a" },
			{ houseID: 4, multiID: 0x406A, name: "Wooden house",  storage: 425, lockdowns: 212, legacyLockdowns: 425, legacySecures: 3, cost: 43800, Era: "t2a" },
			{ houseID: 5, multiID: 0x406C, name: "Wood and plaster house",  storage: 425, lockdowns: 212, legacyLockdowns: 425, legacySecures: 3, cost: 43800, Era: "t2a" },
			{ houseID: 6, multiID: 0x406E, name: "Thatched-roof cottage",  storage: 425, lockdowns: 212, legacyLockdowns: 425, legacySecures: 3, cost: 43800, Era: "t2a" },
			{ houseID: 7, multiID: 0x4070, name: "Blue Tent",  storage: 0, lockdowns: 0, legacyLockdowns: 0, legacySecures: 0, cost: 22800, Era: "t2a" },
			{ houseID: 8, multiID: 0x4072, name: "green tent",  storage: 0, lockdowns: 0, legacyLockdowns: 0, legacySecures: 0, cost: 22800, Era: "t2a" },
			{ houseID: 9, multiID: 0x4074, name: "Brick house",  storage: 1370, lockdowns: 685, legacyLockdowns: 1100, legacySecures: 8, cost: 144500, Era: "t2a" },
			{ houseID: 10, multiID: 0x4076, name: "Two-story wood and plaster house",  storage: 1370, lockdowns: 685, legacyLockdowns: 1370, legacySecures: 10, cost: 192400, Era: "t2a" },
			{ houseID: 11, multiID: 0x4078, name: "Two-story stone and plaster house",  storage: 1370, lockdowns: 685, legacyLockdowns: 1370, legacySecures: 10, cost: 192400, Era: "t2a" },
			{ houseID: 12, multiID: 0x407A, name: "Tower",  storage: 2119, lockdowns: 1059, legacyLockdowns: 2119, legacySecures: 15, cost: 433200, Era: "t2a" },
			{ houseID: 13, multiID: 0x407C, name: "Keep",  storage: 2625, lockdowns: 1312, legacyLockdowns: 2625, legacySecures: 18, cost: 665200, Era: "t2a" },
			{ houseID: 14, multiID: 0x407E, name: "Castle",  storage: 4076, lockdowns: 2038, legacyLockdowns: 4076, legacySecures: 28, cost: 1022800, Era: "t2a" },
			{ houseID: 15, multiID: 0x408C, name: "Large house with patio",  storage: 1370, lockdowns: 685, legacyLockdowns: 1100, legacySecures: 8, cost: 152800, Era: "t2a" },
			{ houseID: 16, multiID: 0x408C, name: "Large Smith with patio",  storage: 1370, lockdowns: 685, legacyLockdowns: 1100, legacySecures: 8, cost: 152800, Era: "t2a" },
			{ houseID: 17, multiID: 0x4BB8, name: "Farmers cabin",  storage: 500, lockdowns: 250, legacyLockdowns: 500, legacySecures: 4, cost: 55000, Era: "t2a" },
			{ houseID: 26, multiID: 0x4098, name: "Small stone tower",  storage: 580, lockdowns: 290, legacyLockdowns: 580, legacySecures: 4, cost: 88000, Era: "uor" },
			{ houseID: 27, multiID: 0x40A2, name: "Small marble workshop",  storage: 425, lockdowns: 212, legacyLockdowns: 425, legacySecures: 3, cost: 63000, Era: "uor" },
			{ houseID: 28, multiID: 0x40A0, name: "Small stone workshop",  storage: 425, lockdowns: 212, legacyLockdowns: 425, legacySecures: 3, cost: 60000, Era: "uor" },
			{ houseID: 29, multiID: 0x409E, name: "Two-story villa",  storage: 1100, lockdowns: 550, legacyLockdowns: 1100, legacySecures: 8, cost: 136000, Era: "uor" },
			{ houseID: 30, multiID: 0x409C, name: "Sandstone house with patio",  storage: 850, lockdowns: 425, legacyLockdowns: 850, legacySecures: 6, cost: 90000, Era: "uor" },
			{ houseID: 31, multiID: 0x409A, name: "Two-story log cabin",  storage: 1100, lockdowns: 550, legacyLockdowns: 1100, legacySecures: 8, cost: 97000, Era: "uor" },
			{ houseID: 32, multiID: 0x4096, name: "Marble house with patio",  storage: 1370, lockdowns: 685, legacyLockdowns: 1370, legacySecures: 10, cost: 192000, Era: "uor" },
		]
	},
	{
		catID: 2,
		name: "2-Story Customizable Houses",
		minEra: "aos",
		entries: [
			{ houseID: 10000, multiID: 0x53EC, name: "7x7 foundation", storage: 425, lockdowns: 212, legacyLockdowns: 212, legacySecures: 4, cost: 30500, Era: "aos" },
			{ houseID: 10001, multiID: 0x53ED, name: "7x8 foundation", storage: 580, lockdowns: 290, legacyLockdowns: 290, legacySecures: 5, cost: 34500, Era: "aos" },
			{ houseID: 10002, multiID: 0x53EE, name: "7x9 foundation", storage: 650, lockdowns: 325, legacyLockdowns: 325, legacySecures: 6, cost: 38500, Era: "aos" },
			{ houseID: 10003, multiID: 0x53EF, name: "7x10 foundation", storage: 700, lockdowns: 350, legacyLockdowns: 350, legacySecures: 6, cost: 42500, Era: "aos" },
			{ houseID: 10004, multiID: 0x53F0, name: "7x11 foundation", storage: 750, lockdowns: 375, legacyLockdowns: 375, legacySecures: 6, cost: 46500, Era: "aos" },
			{ houseID: 10005, multiID: 0x53F1, name: "7x12 foundation", storage: 800, lockdowns: 400, legacyLockdowns: 400, legacySecures: 7, cost: 50500, Era: "aos" },
			{ houseID: 10012, multiID: 0x53F8, name: "8x7 foundation", storage: 580, lockdowns: 290, legacyLockdowns: 290, legacySecures: 5, cost: 34500, Era: "aos" },
			{ houseID: 10013, multiID: 0x53F9, name: "8x8 foundation", storage: 650, lockdowns: 325, legacyLockdowns: 325, legacySecures: 6, cost: 39000, Era: "aos" },
			{ houseID: 10014, multiID: 0x53FA, name: "8x9 foundation", storage: 700, lockdowns: 350, legacyLockdowns: 350, legacySecures: 6, cost: 43500, Era: "aos" },
			{ houseID: 10015, multiID: 0x53FB, name: "8x10 foundation", storage: 750, lockdowns: 375, legacyLockdowns: 375, legacySecures: 6, cost: 48000, Era: "aos" },
			{ houseID: 10016, multiID: 0x53FC, name: "8x11 foundation", storage: 800, lockdowns: 400, legacyLockdowns: 400, legacySecures: 7, cost: 52500, Era: "aos" },
			{ houseID: 10017, multiID: 0x53FD, name: "8x12 foundation", storage: 850, lockdowns: 425, legacyLockdowns: 425, legacySecures: 7, cost: 57000, Era: "aos" },
			{ houseID: 10018, multiID: 0x53FE, name: "8x13 foundation", storage: 1100, lockdowns: 550, legacyLockdowns: 550, legacySecures: 9, cost: 61500, Era: "aos" },
			{ houseID: 10024, multiID: 0x5404, name: "9x7 foundation", storage: 650, lockdowns: 325, legacyLockdowns: 325, legacySecures: 6, cost: 38500, Era: "aos" },
			{ houseID: 10025, multiID: 0x5405, name: "9x8 foundation", storage: 700, lockdowns: 350, legacyLockdowns: 350, legacySecures: 6, cost: 43500, Era: "aos" },
			{ houseID: 10026, multiID: 0x5406, name: "9x9 foundation", storage: 750, lockdowns: 375, legacyLockdowns: 375, legacySecures: 6, cost: 48500, Era: "aos" },
			{ houseID: 10027, multiID: 0x5407, name: "9x10 foundation", storage: 800, lockdowns: 400, legacyLockdowns: 400, legacySecures: 7, cost: 53500, Era: "aos" },
			{ houseID: 10028, multiID: 0x5408, name: "9x11 foundation", storage: 850, lockdowns: 425, legacyLockdowns: 425, legacySecures: 7, cost: 58500, Era: "aos" },
			{ houseID: 10029, multiID: 0x5409, name: "9x12 foundation", storage: 1100, lockdowns: 550, legacyLockdowns: 550, legacySecures: 9, cost: 63500, Era: "aos" },
			{ houseID: 10030, multiID: 0x540A, name: "9x13 foundation", storage: 1100, lockdowns: 550, legacyLockdowns: 550, legacySecures: 9, cost: 68500, Era: "aos" },
			{ houseID: 10036, multiID: 0x5410, name: "10x7 foundation", storage: 700, lockdowns: 350, legacyLockdowns: 350, legacySecures: 6, cost: 42500, Era: "aos" },
			{ houseID: 10037, multiID: 0x5411, name: "10x8 foundation", storage: 750, lockdowns: 375, legacyLockdowns: 375, legacySecures: 6, cost: 48000, Era: "aos" },
			{ houseID: 10038, multiID: 0x5412, name: "10x9 foundation", storage: 800, lockdowns: 400, legacyLockdowns: 400, legacySecures: 7, cost: 53500, Era: "aos" },
			{ houseID: 10039, multiID: 0x5413, name: "10x10 foundation", storage: 850, lockdowns: 425, legacyLockdowns: 425, legacySecures: 7, cost: 59000, Era: "aos" },
			{ houseID: 10040, multiID: 0x5414, name: "10x11 foundation", storage: 1100, lockdowns: 550, legacyLockdowns: 550, legacySecures: 9, cost: 64500, Era: "aos" },
			{ houseID: 10041, multiID: 0x5415, name: "10x12 foundation", storage: 1100, lockdowns: 550, legacyLockdowns: 550, legacySecures: 9, cost: 70000, Era: "aos" },
			{ houseID: 10042, multiID: 0x5416, name: "10x13 foundation", storage: 1150, lockdowns: 575, legacyLockdowns: 575, legacySecures: 10, cost: 75500, Era: "aos" },
			{ houseID: 10048, multiID: 0x541C, name: "11x7 foundation", storage: 750, lockdowns: 375, legacyLockdowns: 375, legacySecures: 6, cost: 46500, Era: "aos" },
			{ houseID: 10049, multiID: 0x541D, name: "11x8 foundation", storage: 800, lockdowns: 400, legacyLockdowns: 400, legacySecures: 7, cost: 52500, Era: "aos" },
			{ houseID: 10050, multiID: 0x541E, name: "11x9 foundation", storage: 850, lockdowns: 425, legacyLockdowns: 425, legacySecures: 7, cost: 58500, Era: "aos" },
			{ houseID: 10051, multiID: 0x541F, name: "11x10 foundation", storage: 1100, lockdowns: 550, legacyLockdowns: 550, legacySecures: 9, cost: 64500, Era: "aos" },
			{ houseID: 10052, multiID: 0x5420, name: "11x11 foundation", storage: 1100, lockdowns: 550, legacyLockdowns: 550, legacySecures: 9, cost: 70500, Era: "aos" },
			{ houseID: 10053, multiID: 0x5421, name: "11x12 foundation", storage: 1150, lockdowns: 575, legacyLockdowns: 575, legacySecures: 10, cost: 76500, Era: "aos" },
			{ houseID: 10054, multiID: 0x5422, name: "11x13 foundation", storage: 1200, lockdowns: 600, legacyLockdowns: 600, legacySecures: 10, cost: 82500, Era: "aos" },
			{ houseID: 10060, multiID: 0x5428, name: "12x7 foundation", storage: 800, lockdowns: 400, legacyLockdowns: 400, legacySecures: 7, cost: 50500, Era: "aos" },
			{ houseID: 10061, multiID: 0x5429, name: "12x8 foundation", storage: 850, lockdowns: 425, legacyLockdowns: 425, legacySecures: 7, cost: 57000, Era: "aos" },
			{ houseID: 10062, multiID: 0x542A, name: "12x9 foundation", storage: 1100, lockdowns: 550, legacyLockdowns: 550, legacySecures: 9, cost: 63500, Era: "aos" },
			{ houseID: 10063, multiID: 0x542B, name: "12x10 foundation", storage: 1100, lockdowns: 550, legacyLockdowns: 550, legacySecures: 9, cost: 70000, Era: "aos" },
			{ houseID: 10064, multiID: 0x542C, name: "12x11 foundation", storage: 1150, lockdowns: 575, legacyLockdowns: 575, legacySecures: 10, cost: 76500, Era: "aos" },
			{ houseID: 10065, multiID: 0x542D, name: "12x12 foundation", storage: 1200, lockdowns: 600, legacyLockdowns: 600, legacySecures: 10, cost: 83000, Era: "aos" },
			{ houseID: 10066, multiID: 0x542E, name: "12x13 foundation", storage: 1250, lockdowns: 625, legacyLockdowns: 625, legacySecures: 10, cost: 89500, Era: "aos" },
			{ houseID: 10073, multiID: 0x5435, name: "13x8 foundation", storage: 1100, lockdowns: 550, legacyLockdowns: 550, legacySecures: 9, cost: 61500, Era: "aos" },
			{ houseID: 10074, multiID: 0x5436, name: "13x9 foundation", storage: 1100, lockdowns: 550, legacyLockdowns: 550, legacySecures: 9, cost: 68500, Era: "aos" },
			{ houseID: 10075, multiID: 0x5437, name: "13x10 foundation", storage: 1150, lockdowns: 575, legacyLockdowns: 575, legacySecures: 10, cost: 75500, Era: "aos" },
			{ houseID: 10076, multiID: 0x5438, name: "13x11 foundation", storage: 1200, lockdowns: 600, legacyLockdowns: 600, legacySecures: 10, cost: 82500, Era: "aos" },
			{ houseID: 10077, multiID: 0x5439, name: "13x12 foundation", storage: 1250, lockdowns: 625, legacyLockdowns: 625, legacySecures: 10, cost: 89500, Era: "aos" },
			{ houseID: 10078, multiID: 0x543A, name: "13x13 foundation", storage: 1300, lockdowns: 650, legacyLockdowns: 650, legacySecures: 11, cost: 96500, Era: "aos" }
		]
	},
	{
		catID: 3,
		name: "3-Story Customizable Houses",
		minEra: "aos",
		entries: [
			{ houseID: 10031, multiID: 0x540B, name: "9x14 foundation", storage: 1150, lockdowns: 575, legacyLockdowns: 575, legacySecures: 10, cost: 73500, Era: "aos" },
			{ houseID: 10043, multiID: 0x5417, name: "10x14 foundation", storage: 1200, lockdowns: 600, legacyLockdowns: 600, legacySecures: 10, cost: 81000, Era: "aos" },
			{ houseID: 10044, multiID: 0x5418, name: "10x15 foundation", storage: 1250, lockdowns: 625, legacyLockdowns: 625, legacySecures: 10, cost: 86500, Era: "aos" },
			{ houseID: 10055, multiID: 0x5423, name: "11x14 foundation", storage: 1250, lockdowns: 625, legacyLockdowns: 625, legacySecures: 10, cost: 88500, Era: "aos" },
			{ houseID: 10056, multiID: 0x5424, name: "11x15 foundation", storage: 1300, lockdowns: 650, legacyLockdowns: 650, legacySecures: 11, cost: 94500, Era: "aos" },
			{ houseID: 10057, multiID: 0x5425, name: "11x16 foundation", storage: 1350, lockdowns: 675, legacyLockdowns: 675, legacySecures: 11, cost: 100500, Era: "aos" },
			{ houseID: 10067, multiID: 0x542F, name: "12x14 foundation", storage: 1300, lockdowns: 650, legacyLockdowns: 650, legacySecures: 11, cost: 96000, Era: "aos" },
			{ houseID: 10068, multiID: 0x5430, name: "12x15 foundation", storage: 1350, lockdowns: 675, legacyLockdowns: 675, legacySecures: 11, cost: 102500, Era: "aos" },
			{ houseID: 10069, multiID: 0x5431, name: "12x16 foundation", storage: 1370, lockdowns: 685, legacyLockdowns: 685, legacySecures: 11, cost: 109000, Era: "aos" },
			{ houseID: 10070, multiID: 0x5432, name: "12x17 foundation", storage: 1370, lockdowns: 685, legacyLockdowns: 685, legacySecures: 11, cost: 115500, Era: "aos" },
			{ houseID: 10079, multiID: 0x543B, name: "13x14 foundation", storage: 1350, lockdowns: 675, legacyLockdowns: 675, legacySecures: 11, cost: 103500, Era: "aos" },
			{ houseID: 10080, multiID: 0x543C, name: "13x15 foundation", storage: 1370, lockdowns: 685, legacyLockdowns: 685, legacySecures: 11, cost: 110500, Era: "aos" },
			{ houseID: 10081, multiID: 0x543D, name: "13x16 foundation", storage: 1370, lockdowns: 685, legacyLockdowns: 685, legacySecures: 11, cost: 117500, Era: "aos" },
			{ houseID: 10082, multiID: 0x543E, name: "13x17 foundation", storage: 2119, lockdowns: 1059, legacyLockdowns: 1059, legacySecures: 17, cost: 124500, Era: "aos" },
			{ houseID: 10083, multiID: 0x543F, name: "13x18 foundation", storage: 2119, lockdowns: 1059, legacyLockdowns: 1059, legacySecures: 17, cost: 131500, Era: "aos" },
			{ houseID: 10086, multiID: 0x5442, name: "14x9 foundation", storage: 1150, lockdowns: 575, legacyLockdowns: 575, legacySecures: 10, cost: 73500, Era: "aos" },
			{ houseID: 10087, multiID: 0x5443, name: "14x10 foundation", storage: 1200, lockdowns: 600, legacyLockdowns: 600, legacySecures: 10, cost: 81000, Era: "aos" },
			{ houseID: 10088, multiID: 0x5444, name: "14x11 foundation", storage: 1250, lockdowns: 625, legacyLockdowns: 625, legacySecures: 10, cost: 88500, Era: "aos" },
			{ houseID: 10089, multiID: 0x5445, name: "14x12 foundation", storage: 1300, lockdowns: 650, legacyLockdowns: 650, legacySecures: 11, cost: 96000, Era: "aos" },
			{ houseID: 10090, multiID: 0x5446, name: "14x13 foundation", storage: 1350, lockdowns: 675, legacyLockdowns: 675, legacySecures: 11, cost: 103500, Era: "aos" },
			{ houseID: 10091, multiID: 0x5447, name: "14x14 foundation", storage: 1370, lockdowns: 685, legacyLockdowns: 685, legacySecures: 11, cost: 111000, Era: "aos" },
			{ houseID: 10092, multiID: 0x5448, name: "14x15 foundation", storage: 1370, lockdowns: 685, legacyLockdowns: 685, legacySecures: 11, cost: 118500, Era: "aos" },
			{ houseID: 10093, multiID: 0x5449, name: "14x16 foundation", storage: 2119, lockdowns: 1059, legacyLockdowns: 1059, legacySecures: 17, cost: 126000, Era: "aos" },
			{ houseID: 10094, multiID: 0x544A, name: "14x17 foundation", storage: 2119, lockdowns: 1059, legacyLockdowns: 1059, legacySecures: 17, cost: 133500, Era: "aos" },
			{ houseID: 10095, multiID: 0x544B, name: "14x18 foundation", storage: 2119, lockdowns: 1059, legacyLockdowns: 1059, legacySecures: 17, cost: 141000, Era: "aos" },
			{ houseID: 10099, multiID: 0x544F, name: "15x10 foundation", storage: 1250, lockdowns: 625, legacyLockdowns: 625, legacySecures: 10, cost: 86500, Era: "aos" },
			{ houseID: 10100, multiID: 0x5450, name: "15x11 foundation", storage: 1300, lockdowns: 650, legacyLockdowns: 650, legacySecures: 11, cost: 94500, Era: "aos" },
			{ houseID: 10101, multiID: 0x5451, name: "15x12 foundation", storage: 1350, lockdowns: 675, legacyLockdowns: 675, legacySecures: 11, cost: 102500, Era: "aos" },
			{ houseID: 10102, multiID: 0x5452, name: "15x13 foundation", storage: 1370, lockdowns: 685, legacyLockdowns: 685, legacySecures: 11, cost: 110500, Era: "aos" },
			{ houseID: 10103, multiID: 0x5453, name: "15x14 foundation", storage: 1370, lockdowns: 685, legacyLockdowns: 685, legacySecures: 11, cost: 118500, Era: "aos" },
			{ houseID: 10104, multiID: 0x5454, name: "15x15 foundation", storage: 2119, lockdowns: 1059, legacyLockdowns: 1059, legacySecures: 17, cost: 126500, Era: "aos" },
			{ houseID: 10105, multiID: 0x5455, name: "15x16 foundation", storage: 2119, lockdowns: 1059, legacyLockdowns: 1059, legacySecures: 17, cost: 134500, Era: "aos" },
			{ houseID: 10106, multiID: 0x5456, name: "15x17 foundation", storage: 2119, lockdowns: 1059, legacyLockdowns: 1059, legacySecures: 17, cost: 142500, Era: "aos" },
			{ houseID: 10107, multiID: 0x5457, name: "15x18 foundation", storage: 2119, lockdowns: 1059, legacyLockdowns: 1059, legacySecures: 17, cost: 150500, Era: "aos" },
			{ houseID: 10112, multiID: 0x545C, name: "16x11 foundation", storage: 1350, lockdowns: 675, legacyLockdowns: 675, legacySecures: 11, cost: 100500, Era: "aos" },
			{ houseID: 10113, multiID: 0x545D, name: "16x12 foundation", storage: 1370, lockdowns: 685, legacyLockdowns: 685, legacySecures: 11, cost: 109000, Era: "aos" },
			{ houseID: 10114, multiID: 0x545E, name: "16x13 foundation", storage: 1370, lockdowns: 685, legacyLockdowns: 685, legacySecures: 11, cost: 117500, Era: "aos" },
			{ houseID: 10115, multiID: 0x545F, name: "16x14 foundation", storage: 2119, lockdowns: 1059, legacyLockdowns: 1059, legacySecures: 17, cost: 126000, Era: "aos" },
			{ houseID: 10116, multiID: 0x5460, name: "16x15 foundation", storage: 2119, lockdowns: 1059, legacyLockdowns: 1059, legacySecures: 17, cost: 134500, Era: "aos" },
			{ houseID: 10117, multiID: 0x5461, name: "16x16 foundation", storage: 2119, lockdowns: 1059, legacyLockdowns: 1059, legacySecures: 17, cost: 143000, Era: "aos" },
			{ houseID: 10118, multiID: 0x5462, name: "16x17 foundation", storage: 2119, lockdowns: 1059, legacyLockdowns: 1059, legacySecures: 17, cost: 151500, Era: "aos" },
			{ houseID: 10119, multiID: 0x5463, name: "16x18 foundation", storage: 2119, lockdowns: 1059, legacyLockdowns: 1059, legacySecures: 17, cost: 160000, Era: "aos" },
			{ houseID: 10125, multiID: 0x5469, name: "17x12 foundation", storage: 1370, lockdowns: 685, legacyLockdowns: 685, legacySecures: 11, cost: 115500, Era: "aos" },
			{ houseID: 10126, multiID: 0x546A, name: "17x13 foundation", storage: 2119, lockdowns: 1059, legacyLockdowns: 1059, legacySecures: 17, cost: 124500, Era: "aos" },
			{ houseID: 10127, multiID: 0x546B, name: "17x14 foundation", storage: 2119, lockdowns: 1059, legacyLockdowns: 1059, legacySecures: 17, cost: 133500, Era: "aos" },
			{ houseID: 10128, multiID: 0x546C, name: "17x15 foundation", storage: 2119, lockdowns: 1059, legacyLockdowns: 1059, legacySecures: 17, cost: 142500, Era: "aos" },
			{ houseID: 10129, multiID: 0x546D, name: "17x16 foundation", storage: 2119, lockdowns: 1059, legacyLockdowns: 1059, legacySecures: 17, cost: 151500, Era: "aos" },
			{ houseID: 10130, multiID: 0x546E, name: "17x17 foundation", storage: 2119, lockdowns: 1059, legacyLockdowns: 1059, legacySecures: 17, cost: 160500, Era: "aos" },
			{ houseID: 10131, multiID: 0x546F, name: "17x18 foundation", storage: 2119, lockdowns: 1059, legacyLockdowns: 1059, legacySecures: 17, cost: 169500, Era: "aos" },
			{ houseID: 10138, multiID: 0x5476, name: "18x13 foundation", storage: 2119, lockdowns: 1059, legacyLockdowns: 1059, legacySecures: 17, cost: 131500, Era: "aos" },
			{ houseID: 10139, multiID: 0x5477, name: "18x14 foundation", storage: 2119, lockdowns: 1059, legacyLockdowns: 1059, legacySecures: 17, cost: 141000, Era: "aos" },
			{ houseID: 10140, multiID: 0x5478, name: "18x15 foundation", storage: 2119, lockdowns: 1059, legacyLockdowns: 1059, legacySecures: 17, cost: 150500, Era: "aos" },
			{ houseID: 10141, multiID: 0x5479, name: "18x16 foundation", storage: 2119, lockdowns: 1059, legacyLockdowns: 1059, legacySecures: 17, cost: 160000, Era: "aos" },
			{ houseID: 10142, multiID: 0x547A, name: "18x17 foundation", storage: 2119, lockdowns: 1059, legacyLockdowns: 1059, legacySecures: 17, cost: 169500, Era: "aos" },
			{ houseID: 10143, multiID: 0x547B, name: "18x18 foundation", storage: 2119, lockdowns: 1059, legacyLockdowns: 1059, legacySecures: 17, cost: 179000, Era: "aos" }
		]
	}
];

/** @type { ( pUser: Character, iUsed: Item ) => boolean } */
function onUseChecked( pUser, iUsed )
{
	if( !ValidateObject( pUser ) || !ValidateObject( iUsed ) || !pUser.socket )
		return false;
	if( !HousePlacementEraEnabled() || pUser.dead )
	{
		pUser.socket.SysMessage( "House placement tools require the Age of Shadows ruleset." );
		return false;
	}

	if( !CheckToolinPack( pUser, iUsed ))
	{
		pUser.socket.SysMessage( "That must be in your pack for you to use it." );
		return false;
	}

	if( !pUser.socket )
		return false;

	pUser.SetTempTag( "HPT_Tool", iUsed.serial );
	pUser.SetTempTag( "HPT_SelectedHouse", 0 );
	HousePlacementMenu( pUser.socket );
	return false;
}

function HousePlacementEraEnabled()
{
	return EraStringToNum( GetServerSetting( "CoreShardEra" )) >= EraStringToNum( "aos" );
}

function HousePlacementToolValid( pUser )
{
	if( !ValidateObject( pUser ) || pUser.dead || !HousePlacementEraEnabled() )
		return false;
	var tool = CalcItemFromSer( parseInt( pUser.GetTempTag( "HPT_Tool" ), 10 ) || 0 );
	return ValidateObject( tool ) && tool.id == 0x14F6 && CheckToolinPack( pUser, tool );
}

function HousePlacementMenu( pSocket )
{
	if( !HousePlacementToolValid( pSocket.currentChar ))
		return;
	pSocket.CloseGump( 5090 + 0xFFFF, 0 );

	var plaementMenu = new Gump;

	var cats = VisibleCategories();
	var catCount = cats.length|0;

	// Layout constants
	var w = 270;
	var firstRowY = 40;
	var rowH = 20;
	var footerH = 30;
	var padBottom = 10;

	var rowsH = catCount * rowH;
	var h = firstRowY + rowsH + footerH + padBottom;
	if( h < 170 )
		h = 170;

	var innerX = 10, innerY = 10, innerW = 250, innerH = h - 20;

	plaementMenu.AddBackground( 0, 0, w, h, 5054 );
	plaementMenu.AddTiledGump( innerX, innerY, innerW, innerH, 2624) ;
	plaementMenu.AddCheckerTrans( innerX, innerY, innerW, innerH );

	plaementMenu.AddText( 55, 12, 0x07FF, "HOUSE PLACEMENT TOOL" );

	// Category buttons: 10 + index (index is in *filtered* list)
	for( var i = 0; i < catCount; i++ )
	{
		var y = firstRowY + ( i * rowH );
		plaementMenu.AddButton( 10, y, 4005, 4007, 1, 0, 10 + i );
		plaementMenu.AddText( 45, y + 2, 0x0481, cats[i].name );
	}

	var closeY = h - 40;
	plaementMenu.AddButton( 10, closeY, 4017, 4019, 1, 0, 0 );
	plaementMenu.AddText( 45, closeY + 2, 0x0481, "Close" );

	// Store visible category mapping for button handling
	// (store catIDs in a temp tag string)
	var map = [];
	for( var m = 0; m < catCount; m++ )
		map.push( "" + cats[m].catID );

	var pUser = pSocket.currentChar;
	if( ValidateObject( pUser ) )
		pUser.SetTempTag( "HPT_CatMap", map.join( "," ));

	plaementMenu.Send( pSocket );
	plaementMenu.Free();
}

/** @type { ( pSocket: Socket, catID: number, page: number ) => void } */
function HouseSelectionMenu( pSocket, catID, page )
{
	pSocket.CloseGump( 5090 + 0xFFFF, 0 );

	var pUser = pSocket.currentChar;
	if( !ValidateObject( pUser ))
		return;

	var cat = CategoryByID( catID );
	if( cat == null || !EraOK( cat ))
	{
		HousePlacementMenu( pSocket );
		return;
	}

	var list = VisibleEntries( cat );
	var total = list.length;

	if( page < 0 )
		page = 0;

	var totalPages = ( total <= 0 ? 1 : Math.floor(( total + 14 - 1 ) / 14 ));
	if( page >= totalPages )
		page = totalPages - 1;

	pUser.SetTempTag( "HPT_Cat", catID );
	pUser.SetTempTag( "HPT_Page", page );

	var houseSelection = new Gump;

	// Outer frame
	houseSelection.AddBackground( 0, 0, 530, 430, 5054 );

	// Title bar
	houseSelection.AddTiledGump( 10, 10, 500, 20, 2624 );
	houseSelection.AddCheckerTrans( 10, 10, 500, 20 );
	houseSelection.AddText( 190, 12, 0x07FF, "HOUSE PLACEMENT TOOL" );

	// Column header bar
	houseSelection.AddTiledGump( 10, 40, 500, 20, 2624 );
	houseSelection.AddCheckerTrans( 10, 40, 500, 20 );

	houseSelection.AddText( 50, 42, 0x0481, "House Description" );
	houseSelection.AddText( 275, 42, 0x0481, EraStringToNum( GetServerSetting( "CoreShardEra" )) >= EraStringToNum( "aos" ) ? "Storage" : "Secures" );
	houseSelection.AddText( 350, 42, 0x0481, "Lockdowns" );
	houseSelection.AddText( 425, 42, 0x0481, "Cost" );

	// List area
	houseSelection.AddTiledGump( 10, 70, 500, 280, 2624 );
	houseSelection.AddCheckerTrans( 10, 70, 500, 280 );

	// Bank balance bar
	houseSelection.AddTiledGump( 10, 370, 500, 20, 2624 );
	houseSelection.AddCheckerTrans( 10, 370, 500, 20 );

	houseSelection.AddText( 10, 372, 0x0481, "Bank Balance:" );
	var balance = BankBalance( pUser );
	houseSelection.AddText( 250, 372, 0x0481, FormatCost( balance ));

	// Bottom bar
	houseSelection.AddTiledGump( 10, 400, 500, 20, 2624 );
	houseSelection.AddCheckerTrans( 10, 400, 500, 20 );

	// Close ( button 1)
	houseSelection.AddButton( 10, 400, 4017, 4019, 1, 0, 0 );
	houseSelection.AddText( 50, 402, 0x0481, "Close" );

	// Prev/Next
	if( page > 0 )
	{
		houseSelection.AddButton( 200, 400, 4014, 4016, 1, 0, 3 );
		houseSelection.AddText( 250, 402, 0x0481, "Previous" );
	}
	if( page < ( totalPages - 1 ))
	{
		houseSelection.AddText( 400, 402, 0x0481, "Next" );
		houseSelection.AddButton( 480, 400, 4005, 4007, 1, 0, 4 );
	}

	// Render rows
	var start = page * 14;
	var end = Math.min( start + 14, total );

	var row = 0;
	for(  var i = start; i < end; i++ )
	{
		var e = list[i];
		var y = 70 + ( row * 20 );

		// Select button: 1000 + index in this category
		houseSelection.AddButton( 10, y + 2, 4005, 4007, 1, 0, 1000 + i );

		// Columns
		var nm = e.name || ( "House " + e.houseID );
		if( nm.length > 40 )
			nm = nm.substr( 0, 40 );

		var aosHousing = EraStringToNum( GetServerSetting( "CoreShardEra" )) >= EraStringToNum( "aos" );
		var storage = ( aosHousing ? e.storage : e.legacySecures )|0;
		var lockdowns = ( aosHousing ? e.lockdowns : e.legacyLockdowns )|0;
		var cost = ( e.cost|0 );

		houseSelection.AddText( 50,  y, 0x0481, nm );
		houseSelection.AddText( 275, y, 0x0481, "" + storage );
		houseSelection.AddText( 350, y, 0x0481, "" + lockdowns );
		houseSelection.AddText( 425, y, 0x0481, FormatCost( cost ));

		row++;
	}

	houseSelection.Send( pSocket );
	houseSelection.Free();
}

/** @type { ( pSocket: Socket, pButton: number, gumpData: any ) => void } */
function onGumpPress( pSocket, pButton, gumpData )
{
	if( !pSocket )
		return;

	var pUser = pSocket.currentChar;
	if( !HousePlacementToolValid( pUser ))
		return;

	// Close / client closed
	if( pButton == 0 )
	{
		pSocket.CloseGump( 5090 + 0xFFFF, 0 );
		return;
	}

	// Category selection: 10 + index
	if( pButton >= 10 && pButton < 200 ) // safe upper bound
	{
		var idx = pButton- 10;

		var raw = pUser.GetTempTag( "HPT_CatMap" );
		var arr = String( raw || "" ).split( "," );
		if( idx >= 0 && idx < arr.length )
		{
			var catID = parseInt( arr[idx], 10 );
			if( !isNaN( catID ))
			{
				HouseSelectionMenu( pSocket, catID, 0 );
				return;
			}
		}
	}

	// Back to categories
	if( pButton == 2 )
	{
		HousePlacementMenu( pSocket );
		return;
	}

	// Paging
	if( pButton == 3 || pButton == 4 )
	{
		var catNow = pUser.GetTempTag( "HPT_Cat" );
		var pageNow = pUser.GetTempTag( "HPT_Page" );

		if( (pButton|0) == 3 ) pageNow--;
		if( (pButton|0) == 4 ) pageNow++;

		HouseSelectionMenu(pSocket, catNow, pageNow);
		return;
	}

	// Selection (1000 + index within category list)
	if( pButton >= 1000 )
	{
		var catID = pUser.GetTempTag( "HPT_Cat" );
		var cat = CategoryByID(catID);

		if( cat == null || !EraOK( cat ))
		{
			HousePlacementMenu(pSocket);
			return;
		}
		var list = VisibleEntries( cat );
		var idxSel = pButton - 1000;
		if( idxSel < 0 || idxSel >= list.length )
		{
			HouseSelectionMenu( pSocket, catID, pUser.GetTempTag( "HPT_Page" ));
			return;
		}

		var entry = list[idxSel];

		// Store the selected listing on the character, not shared socket scratch state.
		pUser.SetTempTag( "HPT_SelectedHouse", entry.houseID );
		pUser.SetTempTag( "HPT_SelectedIndex", idxSel );
		pUser.SetTempTag( "HPT_SelectedCat", catID );

		// Target placement location, using packet coords in callback
		pSocket.CustomTarget( 0, "Select location for house:" );

		// Show preview of house after CustomTarget
        SendHousePreview( pSocket, entry.multiID );
		return;
	}
}

/** @type { ( socket: Socket, ourObj: any ) => void } */
function onCallback0( socket, ourObj )
{
	var pUser = socket.currentChar;
	if( !ValidateObject( pUser ))
		return;

	var entry = EntryFromSocket( socket );
	// Consume the pending selection even on failure or cancellation.
	pUser.SetTempTag( "HPT_SelectedHouse", 0 );
	if( socket.GetWord( 11 ) == 0xFFFF || socket.GetWord( 13 ) == 0xFFFF )
		return;
	if( !HousePlacementToolValid( pUser ) || entry == null )
		return;

	// The native purchase method verifies the target, location, ownership limit
	// and bank balance, creates the owned house, then charges the purchase price.
	var newMulti = PurchaseHouse( pUser, entry.houseID, entry.cost );
	if( !ValidateObject( newMulti ))
	{
		socket.SysMessage( "House placement failed. No purchase was completed." );
		HouseSelectionMenu( socket, pUser.GetTempTag( "HPT_Cat" ), pUser.GetTempTag( "HPT_Page" ));
		return;
	}
	socket.SysMessage( "Your house has been placed." );
	socket.CloseGump( 5090 + 0xFFFF, 0 );
}

// The placement catalog is also the base value reference for AoS house information.
function GetAosHouseCatalogValue( multiID )
{
	if( !HousePlacementEraEnabled() )
		return -1;

	for( var c = 0; c < HousePlacementCategories.length; ++c )
	{
		var entries = HousePlacementCategories[c].entries;
		for( var e = 0; e < entries.length; ++e )
		{
			if( entries[e].multiID == multiID )
				return entries[e].cost;
		}
	}
	return -1;
}

function FormatCost( cost )
{
	var s = "" + ( cost|0 );
	var out = "";
	var cnt = 0;

	for( var i = s.length - 1; i >= 0; i-- )
	{
		out = s.charAt( i ) + out;
		cnt++;
		if( cnt == 3 && i > 0 )
		{
			out = "," + out;
			cnt = 0;
		}
	}
	return out;
}

/** @type { ( bankBox: Item ) => number } */
function CountGoldInBankBox( bankBox )
{
	if( !ValidateObject( bankBox ))
		return 0;
	return bankBox.ResourceCount( 0x0EED );
}

/** @type { ( pUser: Character ) => number } */
function BankBalance( pUser )
{
	var bankBox = pUser.FindItemLayer( 29 );
	return CountGoldInBankBox( bankBox );
}

/** @type { ( socket: Socket ) => any } */
function EntryFromSocket( socket )
{
	var pUser = socket.currentChar;
	if( !ValidateObject( pUser ))
	{
		return null;
	}

	var catID = pUser.GetTempTag( "HPT_SelectedCat" );
	var idx = pUser.GetTempTag( "HPT_SelectedIndex" );

	var cat = CategoryByID( catID );
	if( cat == null || !EraOK( cat ))
	{
		return null;
	}

	var list = VisibleEntries( cat );
	if( idx < 0 || idx >= list.length )
	{
		return null;
	}

	var entry = list[idx];
	return entry.houseID == pUser.GetTempTag( "HPT_SelectedHouse" ) ? entry : null;
}

/** @type { () => any[] } */
function VisibleCategories()
{
	var out = [];
	for( var i = 0; i < HousePlacementCategories.length; i++ )
	{
		var cat = HousePlacementCategories[i];
		if( !EraOK( cat ))
			continue;

		// Only include category if it has at least 1 visible entry
		var visEntries = VisibleEntries( cat );
		if( visEntries.length > 0 )
			out.push( cat );
	}
	return out;
}

/** @type { ( cat: any ) => any[] } */
function VisibleEntries( cat )
{
	var out = [];
	if( !cat || !cat.entries )
		return out;

	for( var i = 0; i < cat.entries.length; i++ )
	{
		var era = cat.entries[i];

		// Entry can be filtered by its own era, AND the category era (already checked)
		if( EraOK( era ))
			out.push( era );
	}
	return out;
}

/** @type { ( pUser: Character, iUsed: Item ) => boolean } */
function CheckToolinPack( pUser, iUsed )
{
	if( !ValidateObject( pUser ) || !ValidateObject( iUsed ))
		return false;
	if( !ValidateObject( pUser.pack ))
		return false;

	var container = iUsed.container;
	while( ValidateObject( container ) && container.isItem )
	{
		if( container == pUser.pack )
			return true;
		container = container.container;
	}
	return false;
}

/** @type { ( catID: number ) => any } */
function CategoryByID( catID )
{
	for( var i = 0; i < HousePlacementCategories.length; i++ )
	{
		if(( HousePlacementCategories[i].catID ) == catID )
			return HousePlacementCategories[i];
	}
	return null;
}

/** @type { ( obj: any ) => boolean } */
function EraOK( obj )
{
	var coreShardEra = EraStringToNum( GetServerSetting( "CoreShardEra" ));

	if( !obj )
		return true;

	// Support "Era": "t2a" shorthand
	if( obj.Era && !obj.minEra )
		obj.minEra = obj.Era;

	if( obj.minEra && coreShardEra < EraStringToNum( obj.minEra ))
		return false;

	if( obj.maxEra && coreShardEra > EraStringToNum( obj.maxEra ))
		return false;

	return true;
}

/** @type { ( pSocket: Socket, multiID: number ) => void } */
function SendHousePreview( pSocket, multiID )
{
	if( !pSocket || !multiID )
	{
		return;
	}

	// Calculate serial to send with multi-placement target cursor
	// [0, 1, targType (0 = hardcoded, 1 = custom target), callbackID]
	var serToSend = [0, 1, 1, 0].reduce(function(acc, val) { 
		return (acc << 8) | val; 
	}) >>> 0;
	var toSend = new Packet;

	var extendedPacket = ( pSocket.clientType >= 10 && pSocket.clientMajorVer >= 7 && pSocket.clientSubVer >= 9 );
	toSend.ReserveSize(( extendedPacket ? 30 : 26 ));

	toSend.WriteByte( 0, 0x99 ); // Packet
	toSend.WriteByte( 1, 0x01 ); // 0x01 = from server, 0x00 = from client
	toSend.WriteLong( 2, serToSend ); // Serial of "deed"
	toSend.WriteByte( 6, 0 ); // Cursor flags

	for( var byteIndex = 7; byteIndex < 18; byteIndex++ )
	{
		toSend.WriteByte( byteIndex, 0 );
	}

	toSend.WriteShort( 18, multiID - 0x4000 ); // Multi ID from house.dfn entry minus 0x4000.
    toSend.WriteShort( 20, 0 ); // xOffset
	toSend.WriteShort( 22, 0 ); // YOffset
    toSend.WriteShort( 24, 0 ); // zOffset
	if( extendedPacket )
	{
		toSend.WriteLong( 26, 0 ); // hue
	}

	pSocket.Send( toSend );
	toSend.Free();
}
