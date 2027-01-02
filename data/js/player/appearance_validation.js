/// <reference path="../definitions.d.ts" />
// @ts-check
// Character creation appearance validation (script 8038).
// Add or adjust body IDs, hair/beard styles, and colour ranges/lists here without recompiling.

const BODY_ELF_MALE = 0x025D;
const BODY_ELF_FEMALE = 0x025E;
const BODY_GARGOYLE_MALE = 0x029A;
const BODY_GARGOYLE_FEMALE = 0x029B;

// Allowed hair item IDs per body type (falls back to "default" for humans/other bodies).
const HAIR_STYLES = {
	[BODY_ELF_MALE]: [
		0x2FBF, // mid long (male)
		0x2FC0, // long feather (both)
		0x2FC1, // short (both)
		0x2FC2, // mullet (both)
		0x2FCD, // long (male)
		0x2FCE, // topknot (both)
		0x2FCF, // long braid (both)
		0x2FD1  // spiked (male)
	],
	[BODY_ELF_FEMALE]: [
		0x2FC0, // long feather (both)
		0x2FC1, // short (both)
		0x2FC2, // mullet (both)
		0x2FCC, // flower (female)
		0x2FCE, // topknot (both)
		0x2FCF, // long braid (both)
		0x2FD0, // buns (female)
		0x2FD1  // spiked (male)
	],
	[BODY_GARGOYLE_MALE]: [
		0x4258, 0x4259, 0x425A, 0x425B,
		0x425C, 0x425D, 0x425E, 0x425F
	],
	[BODY_GARGOYLE_FEMALE]: [
		0x4261, 0x4262, 0x4273, 0x4274,
		0x4275, 0x4276, 0x42AA, 0x42AB
	],
	default: [
		0x203B, 0x203C, 0x203D,
		0x2044, 0x2045, 0x2046, 0x2047, 0x2048, 0x2049, 0x204A
	]
};

// Allowed beard/facial hair item IDs per body type.
const BEARD_STYLES = {
	[BODY_GARGOYLE_MALE]: [
		0x42AD, 0x42AE, 0x42AF, 0x42B0
	],
	default: [
		0x203E, 0x203F, 0x2040, 0x2041,
		0x204B, 0x204C, 0x204D
	]
};

// Enhanced Client facial appearance item ranges.
const GARGOYLE_FACE_STYLES = { min: 0x5679, max: 0x567E };
const FACE_STYLES = {
	[BODY_GARGOYLE_MALE]: GARGOYLE_FACE_STYLES,
	[BODY_GARGOYLE_FEMALE]: GARGOYLE_FACE_STYLES,
	default: { min: 0x3B44, max: 0x3B4D }
};

function ValidFaceStyle( id, bodyId )
{
	const rule = FACE_STYLES[bodyId] || FACE_STYLES.default;
	return id >= rule.min && id <= rule.max;
}

const ELF_SKIN_COLOURS = {
	allowed: [
		191, 589, 590, 591, 851, 865, 871, 884, 885, 886,
		897, 898, 899, 900, 901, 905, 990, 997, 998, 1000,
		1001, 1072, 1191, 1246, 1309, 1343, 1401, 1899, 1900, 1901,
		2101, 2307
	],
	fallback: 191
};

const GARGOYLE_SKIN_COLOURS = { min: 0x06DB, max: 0x06F3 };
const HUMAN_SKIN_COLOURS = { min: 0x03EA, max: 0x0422 };

// Skin colour rule per body type: either { allowed: number[], fallback: number } or { min: number, max: number }.
const SKIN_COLOURS = {
	[BODY_ELF_MALE]: ELF_SKIN_COLOURS,
	[BODY_ELF_FEMALE]: ELF_SKIN_COLOURS,
	[BODY_GARGOYLE_MALE]: GARGOYLE_SKIN_COLOURS,
	[BODY_GARGOYLE_FEMALE]: GARGOYLE_SKIN_COLOURS,
	default: HUMAN_SKIN_COLOURS
};

const ELF_HAIR_COLOURS = {
	allowed: [
		52, 53, 54, 55, 56, 57, 88, 142, 143, 144,
		145, 146, 257, 296, 303, 345, 346, 347, 348, 349,
		350, 445, 484, 499, 519, 529, 569, 593, 620, 707,
		713, 797, 798, 799, 800, 801, 802, 803, 804, 805,
		806, 873, 902, 903, 904, 905, 906, 1437, 1720, 1829,
		2131
	],
	fallback: 52
};

const GARGOYLE_HAIR_COLOURS = { min: 0x06E0, max: 0x076B };
const HUMAN_HAIR_COLOURS = { min: 0x044E, max: 0x04AD };

// Hair colour rule per body type: either { allowed: number[], fallback: number } or { min: number, max: number }.
const HAIR_COLOURS = {
	[BODY_ELF_MALE]: ELF_HAIR_COLOURS,
	[BODY_ELF_FEMALE]: ELF_HAIR_COLOURS,
	[BODY_GARGOYLE_MALE]: GARGOYLE_HAIR_COLOURS,
	[BODY_GARGOYLE_FEMALE]: GARGOYLE_HAIR_COLOURS,
	default: HUMAN_HAIR_COLOURS
};

// Beard colour rules default to the same ranges as hair colours.
const BEARD_COLOURS = {
	[BODY_GARGOYLE_MALE]: GARGOYLE_HAIR_COLOURS,
	default: HUMAN_HAIR_COLOURS
};

function GetHairStyles( bodyId )
{
	return ( HAIR_STYLES[bodyId] || HAIR_STYLES.default ).slice();
}

function GetBeardStyles( bodyId )
{
	return ( BEARD_STYLES[bodyId] || BEARD_STYLES.default ).slice();
}

function RandomAppearanceColour( rule )
{
	return Array.isArray( rule.allowed )
		? rule.allowed[RandomNumber( 0, rule.allowed.length - 1 )]
		: RandomNumber( rule.min, rule.max );
}

function GetRandomDisguiseAppearance( bodyId, canHaveBeard )
{
	const hair = GetHairStyles( bodyId );
	const beard = canHaveBeard ? GetBeardStyles( bodyId ) : [];
	return {
		hairStyle: hair.length ? hair[RandomNumber( 0, hair.length - 1 )] : 0,
		hairColour: RandomAppearanceColour( HAIR_COLOURS[bodyId] || HAIR_COLOURS.default ),
		beardStyle: beard.length ? beard[RandomNumber( 0, beard.length - 1 )] : 0,
		beardColour: RandomAppearanceColour( BEARD_COLOURS[bodyId] || BEARD_COLOURS.default )
	};
}

function ClampColour( value, minimum, maximum )
{
	return Math.max( Math.min( value, maximum ), minimum );
}

function ResolveColourRule( id, rule )
{
	if( Array.isArray( rule.allowed ))
	{
		return rule.allowed.includes( id ) ? id : rule.fallback;
	}
	return ClampColour( id, rule.min, rule.max );
}

/** @type { ( id: number, bodyId: number ) => boolean } */
function ValidHairStyle( id, bodyId )
{
	const allowed = HAIR_STYLES[bodyId] || HAIR_STYLES.default;
	return allowed.includes( id );
}

/** @type { ( id: number, bodyId: number ) => boolean } */
function ValidBeard( id, bodyId )
{
	const allowed = BEARD_STYLES[bodyId] || BEARD_STYLES.default;
	return allowed.includes( id );
}

/** @type { ( id: number, bodyId: number ) => number } */
function ValidSkinColour( id, bodyId )
{
	const rule = SKIN_COLOURS[bodyId] || SKIN_COLOURS.default;
	return ResolveColourRule( id, rule );
}

/** @type { ( id: number, bodyId: number ) => number } */
function ValidHairColour( id, bodyId )
{
	const rule = HAIR_COLOURS[bodyId] || HAIR_COLOURS.default;
	return ResolveColourRule( id, rule );
}

/** @type { ( id: number, bodyId: number ) => number } */
function ValidBeardColour( id, bodyId )
{
	const rule = BEARD_COLOURS[bodyId] || BEARD_COLOURS.default;
	return ResolveColourRule( id, rule );
}

// Tweak uses these same appearance rules, including custom per-body entries.
// Unknown (non-playable) bodies retain the GM's raw editor values.
function ApplyTweakAppearance( target, property, value, bodyId, useRaceRules, canHaveBeard )
{
	if( !ValidateObject( target ) || !target.isChar || !Number.isInteger( value ) || value < 0 || value > 0xFFFF )
		return "Invalid appearance value.";
	if( property === "colour" || property === "orgSkin" )
	{
		const hue = useRaceRules ? ( ValidSkinColour( value & 0x3FFF, bodyId ) | ( value & 0xC000 )) : value;
		target[property] = hue;
		return TweakAppearanceResult( property, bodyId, value, hue, useRaceRules );
	}
	const beard = property === "beardStyle" || property === "beardColour";
	const style = property === "hairStyle" || property === "beardStyle";
	if( !style && property !== "hairColour" && property !== "beardColour" ) return "Invalid appearance property.";
	const styleProperty = beard ? "beardStyle" : "hairStyle";
	const colourProperty = beard ? "beardColour" : "hairColour";
	const layer = beard ? 0x10 : 0x0B;
	let item = target.FindItemLayer( layer );
	if( style && value === 0 )
	{
		if( ValidateObject( item )) item.Delete();
		target[styleProperty] = 0;
		target[colourProperty] = 0;
		return TweakAppearanceResult( property, bodyId, value, 0, useRaceRules );
	}
	if( useRaceRules && beard && !canHaveBeard ) return "This body does not support a beard.";
	if( !style )
	{
		const hue = useRaceRules ? ( beard ? ValidBeardColour( value, bodyId ) : ValidHairColour( value, bodyId )) : value;
		if( ValidateObject( item ))
		{
			item.colour = hue;
			item.Refresh();
		}
		target[colourProperty] = hue;
		return TweakAppearanceResult( property, bodyId, value, hue, useRaceRules );
	}
	if( useRaceRules && !( beard ? ValidBeard( value, bodyId ) : ValidHairStyle( value, bodyId )))
		return "That style is not defined for this body in appearance_validation.js.";
	let hue = target[colourProperty];
	if( ValidateObject( item ))
	{
		item.id = value;
		hue = item.colour;
		item.Refresh();
	}
	else
	{
		if( useRaceRules ) hue = beard ? ValidBeardColour( hue, bodyId ) : ValidHairColour( hue, bodyId );
		item = CreateBlankItem( target.socket || null, target, 1, beard ? "beard" : "hair", value, hue, "ITEM", false );
		if( !ValidateObject( item )) return "Could not create the appearance item.";
		item.decayable = false;
		item.layer = layer;
		item.container = target;
		if( !ValidateObject( item.container ) || item.container.serial !== target.serial )
		{
			item.Delete();
			return "Could not equip the appearance item.";
		}
	}
	target[styleProperty] = value;
	target[colourProperty] = hue;
	return TweakAppearanceResult( property, bodyId, value, value, useRaceRules );
}

function TweakAppearanceResult( property, bodyId, requested, accepted, useRaceRules )
{
	if( GetServerSetting( "DEBUGAPPEARANCE" ))
		Console.Print( "[Tweak Appearance JS 8038] " + property + ": body=0x" + bodyId.toString( 16 ) + " input=0x" + requested.toString( 16 ) + " -> 0x" + accepted.toString( 16 ) + ( useRaceRules ? " (race rules)" : " (raw GM value)" ) + "\n" );
	return "OK";
}
