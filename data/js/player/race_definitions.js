/// <reference path="../definitions.d.ts" />
// @ts-check
// Playable race and body definitions (script 8039).
// Single source of truth used by both C++ core and JS scripts.
//
// To add a new race (e.g. Dwarf):
//   1. Add its male/female body entries to BODY_DEFS below (ghostBodyId and
//      packetSex maps are derived automatically).
//   2. Add its race entry to CREATION_RACES if selectable at character creation.
//   3. Add its hair/beard/skin/hair-colour rules in data/js/player/appearance_validation.js.
//   4. Define the matching race section in data/dfndata/races/races.dfn (if used).

const BODY_HUMAN_MALE = 0x0190;
const BODY_HUMAN_FEMALE = 0x0191;
const BODY_ELF_MALE = 0x025D;
const BODY_ELF_FEMALE = 0x025E;
const BODY_GARGOYLE_MALE = 0x029A;
const BODY_GARGOYLE_FEMALE = 0x029B;

// BodyType enum values from source/enums.h
const BT_HUMAN = 0;
const BT_ELF = 1;
const BT_GARGOYLE = 2;
const BT_OTHER = 3;

const DEFAULT_MALE_DEATH_SOUND = { min: 0x015A, max: 0x015D };
const DEFAULT_FEMALE_DEATH_SOUND = { min: 0x0150, max: 0x0153 };
const DEFAULT_MALE_HIT_SOUND = { min: 0x0155, max: 0x0158 };
const DEFAULT_FEMALE_HIT_SOUND = { min: 0x014B, max: 0x014F };

// Per-body metadata.
// - raceId: race index matching races.dfn
// - bodyType: BT_HUMAN (0) | BT_ELF (1) | BT_GARGOYLE (2) | BT_OTHER (3)
// - packetRace: UO status packet race byte (1 = human, 2 = elf, 3 = gargoyle)
// - packetSex: UO status packet sex byte
// - genderIndex: optional unique editor gender index when sharing a packetSex with another race
// - incognitoNameList: optional name-list ID; includes this form in Incognito randomization
// - gender: "male" | "female"
// - ghostBodyId: body ID applied on player death
// - canHaveCreationBeard: whether player can pick a beard at character creation
// - canReceiveGateBeard: whether a race gate with RequiresBeard adds a beard
// - defaultBeardId: beard item ID granted by race gate RequiresBeard (optional)
// - canFly: enables flying/levitate flag for this body
// - canMount: whether this body may mount horses/mounts
// - isPlayable: true for playable living character bodies (corpse decay, bandages)
// - deathSound: { min, max } SFX range on death (optional; omit to use creature SND_DIE)
// - hitSound: { min, max } SFX range on hit (optional; omit to use creature SND_DEFEND)
// - defaultNewbieSection: newbie.dfn section for starter clothing
// - professionRaceSuffix: appended to "PROFESSION <n>" in newbie.dfn
// - skipDefaultOnProfession: skip defaultNewbieSection when a profession kit is applied
const BODY_DEFS = {
	[BODY_HUMAN_MALE]: {
		raceId: 0,
		bodyType: BT_HUMAN,
		packetRace: 1,
		packetSex: 0,
		incognitoNameList: 1,
		gender: "male",
		ghostBodyId: 0x0192,
		canHaveCreationBeard: true,
		canReceiveGateBeard: true,
		defaultBeardId: 0x204C,
		canFly: false,
		canMount: true,
		isPlayable: true,
		deathSound: DEFAULT_MALE_DEATH_SOUND,
		hitSound: DEFAULT_MALE_HIT_SOUND,
		defaultNewbieSection: "DEFAULT MALE",
		professionRaceSuffix: "",
		skipDefaultOnProfession: false
	},
	[BODY_HUMAN_FEMALE]: {
		raceId: 0,
		bodyType: BT_HUMAN,
		packetRace: 1,
		packetSex: 1,
		incognitoNameList: 2,
		gender: "female",
		ghostBodyId: 0x0193,
		canHaveCreationBeard: false,
		canReceiveGateBeard: false,
		canFly: false,
		canMount: true,
		isPlayable: true,
		deathSound: DEFAULT_FEMALE_DEATH_SOUND,
		hitSound: DEFAULT_FEMALE_HIT_SOUND,
		defaultNewbieSection: "DEFAULT FEMALE",
		professionRaceSuffix: "",
		skipDefaultOnProfession: false
	},
	[BODY_ELF_MALE]: {
		raceId: 1,
		bodyType: BT_ELF,
		packetRace: 2,
		packetSex: 2,
		incognitoNameList: 3,
		gender: "male",
		ghostBodyId: 0x025F,
		canHaveCreationBeard: false,
		canReceiveGateBeard: true,
		defaultBeardId: 0x204C,
		canFly: false,
		canMount: true,
		isPlayable: true,
		deathSound: DEFAULT_MALE_DEATH_SOUND,
		hitSound: DEFAULT_MALE_HIT_SOUND,
		defaultNewbieSection: "DEFAULT ELF MALE",
		professionRaceSuffix: " ELF",
		skipDefaultOnProfession: false
	},
	[BODY_ELF_FEMALE]: {
		raceId: 1,
		bodyType: BT_ELF,
		packetRace: 2,
		packetSex: 3,
		incognitoNameList: 4,
		gender: "female",
		ghostBodyId: 0x0260,
		canHaveCreationBeard: false,
		canReceiveGateBeard: false,
		canFly: false,
		canMount: true,
		isPlayable: true,
		deathSound: DEFAULT_FEMALE_DEATH_SOUND,
		hitSound: DEFAULT_FEMALE_HIT_SOUND,
		defaultNewbieSection: "DEFAULT ELF FEMALE",
		professionRaceSuffix: " ELF",
		skipDefaultOnProfession: false
	},
	[BODY_GARGOYLE_MALE]: {
		raceId: 2,
		bodyType: BT_GARGOYLE,
		packetRace: 3,
		packetSex: 4,
		gender: "male",
		ghostBodyId: 0x02B6,
		canHaveCreationBeard: true,
		canReceiveGateBeard: false,
		canFly: true,
		canMount: false,
		isPlayable: true,
		deathSound: DEFAULT_MALE_DEATH_SOUND,
		hitSound: DEFAULT_MALE_HIT_SOUND,
		defaultNewbieSection: "DEFAULT GARG MALE",
		professionRaceSuffix: " GARG MALE",
		skipDefaultOnProfession: true
	},
	[BODY_GARGOYLE_FEMALE]: {
		raceId: 2,
		bodyType: BT_GARGOYLE,
		packetRace: 3,
		packetSex: 5,
		gender: "female",
		ghostBodyId: 0x02B7,
		canHaveCreationBeard: false,
		canReceiveGateBeard: false,
		canFly: true,
		canMount: false,
		isPlayable: true,
		deathSound: DEFAULT_FEMALE_DEATH_SOUND,
		hitSound: DEFAULT_FEMALE_HIT_SOUND,
		defaultNewbieSection: "DEFAULT GARG FEMALE",
		professionRaceSuffix: " GARG FEMALE",
		skipDefaultOnProfession: true
	},
	// Savage bodies (used by race gates, body type checks, death sounds, and death body mapping).
	0x00B7: { bodyType: BT_HUMAN, gender: "male", ghostBodyId: 0x0192, deathSound: DEFAULT_MALE_DEATH_SOUND },
	0x00B9: { bodyType: BT_HUMAN, gender: "male", ghostBodyId: 0x0192, deathSound: DEFAULT_MALE_DEATH_SOUND },
	0x02EE: { bodyType: BT_HUMAN, gender: "male", ghostBodyId: 0x0192, deathSound: DEFAULT_MALE_DEATH_SOUND },
	0x00B8: { bodyType: BT_HUMAN, gender: "female", ghostBodyId: 0x0192, deathSound: DEFAULT_FEMALE_DEATH_SOUND },
	0x00BA: { bodyType: BT_HUMAN, gender: "female", ghostBodyId: 0x0192, deathSound: DEFAULT_FEMALE_DEATH_SOUND },
	0x02EF: { bodyType: BT_HUMAN, gender: "female", ghostBodyId: 0x0192, deathSound: DEFAULT_FEMALE_DEATH_SOUND }
};

// Derived reverse lookup maps so each race/body only needs to be defined once in BODY_DEFS.
const GHOST_BODY_MAP = {};
const GENDER_INDEX_TO_LIVING = {};
const GENDER_INDEX_TO_GHOST = {};
for( const [idStr, def] of Object.entries( BODY_DEFS ))
{
	const id = Number( idStr );
	if( typeof def.ghostBodyId === "number" && !Object.prototype.hasOwnProperty.call( GHOST_BODY_MAP, def.ghostBodyId ))
	{
		GHOST_BODY_MAP[def.ghostBodyId] = def;
	}
	const genderIndex = def.genderIndex ?? def.packetSex;
	if( typeof genderIndex === "number" && !Object.prototype.hasOwnProperty.call( GENDER_INDEX_TO_LIVING, genderIndex ))
	{
		GENDER_INDEX_TO_LIVING[genderIndex] = id;
		if( typeof def.ghostBodyId === "number" )
		{
			GENDER_INDEX_TO_GHOST[genderIndex] = def.ghostBodyId;
		}
	}
}

// Character creation race mapping by client race ID (SA3D/HS3D).
// Add custom races here (e.g. 3: { male: 0x0310, female: 0x0311, requires: "none" }).
// requires: "none" | "elf" | "gargoyle"
const CREATION_RACES = {
	0: { male: BODY_HUMAN_MALE, female: BODY_HUMAN_FEMALE, requires: "none" },
	1: { male: BODY_ELF_MALE, female: BODY_ELF_FEMALE, requires: "elf" },
	2: { male: BODY_GARGOYLE_MALE, female: BODY_GARGOYLE_FEMALE, requires: "gargoyle" }
};

// SA2D+ client sex byte mapping (0-7).
const SA2D_SEX_MAP = {
	0: { race: 0, female: false },
	1: { race: 0, female: true },
	2: { race: 0, female: false },
	3: { race: 0, female: true },
	4: { race: 1, female: false },
	5: { race: 1, female: true },
	6: { race: 2, female: false },
	7: { race: 2, female: true }
};

// Legacy (< SA2D) client sex byte mapping (0-3).
const LEGACY_SEX_MAP = {
	0: { race: 0, female: false },
	1: { race: 0, female: true },
	2: { race: 1, female: false },
	3: { race: 1, female: true }
};

function GetBodyDef( bodyId )
{
	return Object.prototype.hasOwnProperty.call( BODY_DEFS, bodyId ) ? BODY_DEFS[bodyId] : null;
}

function GetBodyOrGhostDef( bodyId )
{
	return GetBodyDef( bodyId )
		|| ( Object.prototype.hasOwnProperty.call( GHOST_BODY_MAP, bodyId ) ? GHOST_BODY_MAP[bodyId] : null );
}

function PickSoundFromRange( range )
{
	if( !range || typeof range.min !== "number" || typeof range.max !== "number" )
		return -1;
	if( range.min === range.max )
		return range.min;
	return RandomNumber( range.min, range.max );
}

function IsRaceAllowed( rule, elfCreation, gargCreation )
{
	if( rule.requires === "elf" ) return !!elfCreation;
	if( rule.requires === "gargoyle" ) return !!gargCreation;
	return true;
}

// clientMode: 2 = SA3D/HS3D, 1 = >= SA2D, 0 = legacy (< SA2D)
function ResolveCreateBody( clientMode, sex, raceByte, elfCreation, gargCreation )
{
	let targetRace = 0;
	let isFemale = false;

	if( clientMode === 2 )
	{
		targetRace = raceByte;
		isFemale = ( sex === 1 );
	}
	else if( clientMode === 1 )
	{
		const entry = SA2D_SEX_MAP[sex];
		if( entry )
		{
			targetRace = entry.race;
			isFemale = entry.female;
		}
	}
	else
	{
		const entry = LEGACY_SEX_MAP[sex];
		if( entry )
		{
			targetRace = entry.race;
			isFemale = entry.female;
		}
	}

	const rule = Object.prototype.hasOwnProperty.call( CREATION_RACES, targetRace )
		? CREATION_RACES[targetRace]
		: CREATION_RACES[0];

	let bodyId;
	if( IsRaceAllowed( rule, elfCreation, gargCreation ))
	{
		bodyId = isFemale ? rule.female : rule.male;
	}
	else
	{
		bodyId = isFemale ? BODY_HUMAN_FEMALE : BODY_HUMAN_MALE;
	}

	const def = GetBodyDef( bodyId );
	return {
		bodyId: bodyId,
		raceId: ( def && typeof def.raceId === "number" ) ? def.raceId : 0,
		canFly: !!( def && def.canFly )
	};
}

function GetRaceForBody( bodyId )
{
	const def = GetBodyOrGhostDef( bodyId );
	return ( def && typeof def.raceId === "number" ) ? def.raceId : 0;
}

function GetBodyType( bodyId )
{
	const def = GetBodyOrGhostDef( bodyId );
	return ( def && typeof def.bodyType === "number" ) ? def.bodyType : BT_OTHER;
}

function GetPacketRace( bodyId )
{
	const def = GetBodyOrGhostDef( bodyId );
	return ( def && typeof def.packetRace === "number" ) ? def.packetRace : 1;
}

function GetPacketSex( bodyId )
{
	const def = GetBodyOrGhostDef( bodyId );
	return ( def && typeof def.packetSex === "number" ) ? def.packetSex : -1;
}

function GetGenderIndex( bodyId )
{
	const def = GetBodyOrGhostDef( bodyId );
	return def ? ( def.genderIndex ?? def.packetSex ?? -1 ) : -1;
}

function IsGhostBody( bodyId )
{
	return Object.prototype.hasOwnProperty.call( GHOST_BODY_MAP, bodyId );
}

function GetIncognitoForm()
{
	const maxBody = GetServerSetting( "MAXBODYID" );
	const forms = Object.entries( BODY_DEFS ).filter( ([id, def]) =>
		def.isPlayable && def.incognitoNameList && Number( id ) <= maxBody );
	if( !forms.length ) return null;
	const [id, def] = forms[RandomNumber( 0, forms.length - 1 )];
	return { bodyId: Number( id ), nameList: String( def.incognitoNameList ), canHaveBeard: !!def.canHaveCreationBeard };
}

function GetLivingBodyByGender( genderIndex )
{
	return Object.prototype.hasOwnProperty.call( GENDER_INDEX_TO_LIVING, genderIndex )
		? GENDER_INDEX_TO_LIVING[genderIndex]
		: -1;
}

function GetGhostBodyByGender( genderIndex )
{
	return Object.prototype.hasOwnProperty.call( GENDER_INDEX_TO_GHOST, genderIndex )
		? GENDER_INDEX_TO_GHOST[genderIndex]
		: -1;
}

function GetGhostBodyId( bodyId )
{
	const def = GetBodyDef( bodyId );
	return ( def && typeof def.ghostBodyId === "number" ) ? def.ghostBodyId : 0x0193;
}

function CanBodyHaveCreationBeard( bodyId )
{
	const def = GetBodyDef( bodyId );
	return !!( def && def.canHaveCreationBeard );
}

function CanBodyReceiveGateBeard( bodyId )
{
	const def = GetBodyDef( bodyId );
	return !!( def && def.canReceiveGateBeard );
}

function GetDefaultBeardId( bodyId )
{
	const def = GetBodyDef( bodyId );
	return ( def && typeof def.defaultBeardId === "number" ) ? def.defaultBeardId : 0x204C;
}

function CanBodyFly( bodyId )
{
	const def = GetBodyDef( bodyId );
	return !!( def && def.canFly );
}

function CanBodyMount( bodyId )
{
	const def = GetBodyDef( bodyId );
	// Unknown/custom bodies default to mountable unless explicitly disabled.
	return def && typeof def.canMount === "boolean" ? def.canMount : true;
}

function IsMaleBody( bodyId )
{
	const def = GetBodyOrGhostDef( bodyId );
	return !!( def && def.gender === "male" );
}

function IsFemaleBody( bodyId )
{
	const def = GetBodyOrGhostDef( bodyId );
	return !!( def && def.gender === "female" );
}

function IsPlayableBody( bodyId )
{
	const def = GetBodyDef( bodyId );
	return !!( def && def.isPlayable );
}

function IsPlayableOrGhostBody( bodyId )
{
	const def = GetBodyOrGhostDef( bodyId );
	return !!( def && def.isPlayable );
}

function GetDeathSoundForBody( bodyId )
{
	const def = GetBodyDef( bodyId );
	return def ? PickSoundFromRange( def.deathSound ) : -1;
}

function GetHitSoundForBody( bodyId )
{
	const def = GetBodyDef( bodyId );
	return def ? PickSoundFromRange( def.hitSound ) : -1;
}

function SkipDefaultOnProfession( bodyId )
{
	const def = GetBodyDef( bodyId );
	return !!( def && def.skipDefaultOnProfession );
}

function GetDefaultNewbieSection( bodyId )
{
	const def = GetBodyDef( bodyId );
	return ( def && typeof def.defaultNewbieSection === "string" ) ? def.defaultNewbieSection : "";
}

function GetProfessionRaceSuffix( bodyId )
{
	const def = GetBodyDef( bodyId );
	return ( def && typeof def.professionRaceSuffix === "string" ) ? def.professionRaceSuffix : "";
}

// Tweak uses the same gender/body mapping as character creation and the core.
function GetTweakGenderChoices()
{
	return Object.keys( GENDER_INDEX_TO_LIVING ).map( Number ).sort(( a, b ) => a - b ).map( index => {
		const id = GENDER_INDEX_TO_LIVING[index];
		return index + " = 0x" + id.toString( 16 );
	}).join( "; " );
}

function GetMaxGenderIndex()
{
	return Math.max( 0, ...Object.keys( GENDER_INDEX_TO_LIVING ).map( Number ));
}
