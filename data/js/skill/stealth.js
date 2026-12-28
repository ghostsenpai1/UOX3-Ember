/// <reference path="../definitions.d.ts" />
// @ts-check
function SkillRegistration()
{
	RegisterSkill( 47, true );	// Stealth
}

/** @type { ( skillUse: BaseObject, skillUsed: number, objType: 0 | 1 ) => boolean } */
function onSkill( pUser, skillUsed, objType )
{
	var pSock = pUser.socket;
	if( pSock )
	{
		var aos = EraStringToNum( GetServerSetting( "CoreShardEra" )) >= EraStringToNum( "aos" );
		if( pUser.isonhorse )
		{
			pSock.SysMessage( GetDictionaryEntry( 837, pSock.language )); // You cannot stealth while mounted.
		}
		else if( pUser.visible != 1 )
		{
			pSock.SysMessage( GetDictionaryEntry( 836, pSock.language )); // You must hide first.
		}
		else if( ( aos ? pUser.baseskills.hiding : pUser.skills.hiding ) < ( aos && EraStringToNum( GetServerSetting( "CoreShardEra" )) < EraStringToNum( "se" ) ? 800 : 700 ))
		{
			pSock.SysMessage( GetDictionaryEntry( 838, pSock.language )); // You are not hidden well enough. Become better at hiding.
			pUser.visible = 0;
			pUser.stealth = -1;
		}
		else if( aos ? !CheckAosStealth( pUser ) : !pUser.CheckSkill( 47, 0, pUser.skillCaps.stealth ))
		{
			pUser.visible = 0;
			pUser.stealth = -1;
		}
		else
		{
			pSock.SysMessage( GetDictionaryEntry( 839, pSock.language )); // You begin to move quietly.
			pUser.visible = 1;
			pUser.stealth = 0;
		}
	}
	return true;
}

// AoS armor penalties are material/body-position based, not elemental resistance.
function CheckAosStealth( pUser )
{
	var layers = [ 4, 5, 6, 7, 10, 13, 17, 19, 20, 22, 23, 24 ];
	var armor = 0;
	for( var i = 0; i < layers.length; ++i )
	{
		var item = pUser.FindItemLayer( layers[i] );
		if( !ValidateObject( item ) || item.aosMageArmor > 0 ) continue;
		armor += AosStealthArmorRating( item );
	}
	if( armor >= 42 )
	{
		pUser.socket.SysMessage( "Your armor is too cumbersome to move quietly." );
		return false;
	}
	return pUser.CheckSkill( 47, -200 + armor * 20, 600 + armor * 20 );
}

// Each group identifies pieces with the same material and body position.
// Cloth, ordinary/special leather, and shields have no penalty.
function AosStealthArmorRating( item )
{
	switch( item.id )
	{
		// Studded: neck/hands 2, arms 4, legs 6, chest 10.
		case 0x13d6: case 0x13d5: case 0x13dd: case 0x279d: case 0x27e8: return 2;
		case 0x13d4: case 0x13dc: case 0x277f: case 0x27ca: return 4;
		case 0x13da: case 0x13e1: case 0x2787: case 0x27d2: case 0x278b: case 0x27d6: return 6;
		case 0x13db: case 0x13e2: case 0x1c02: case 0x1c03: case 0x1c0c: case 0x1c0d: case 0x277c: case 0x27c7: return 10;
		// Ring, bone, dragon and plate gloves; plate neck.
		case 0x13eb: case 0x13f2: case 0x1450: case 0x1455:
		case 0x2643: case 0x2644: case 0x1414: case 0x1418:
		case 0x1413: case 0x2779: case 0x27c4: return 5;
		// Helmets and arms, except leather/studded.
		case 0x13bb: case 0x13c0: case 0x13ee: case 0x13ef:
		case 0x144e: case 0x1453: case 0x1451: case 0x1456:
		case 0x2657: case 0x2658: case 0x2645: case 0x2646:
		case 0x1408: case 0x1409: case 0x140a: case 0x140b:
		case 0x140c: case 0x140d: case 0x140e: case 0x140f:
		case 0x1410: case 0x1417: case 0x1412: case 0x1419:
		case 0x1f0b: case 0x2774: case 0x27bf: case 0x2775: case 0x27c0:
		case 0x2777: case 0x27c2: case 0x2778: case 0x27c3: case 0x2780: case 0x27cb: case 0x2781: case 0x27cc:
		case 0x2784: case 0x27cf: case 0x2785: case 0x27d0: case 0x2789: case 0x27d4: case 0x236c: case 0x236d: return 10;
		// Metal, bone and dragon leggings.
		case 0x13f0: case 0x13f1: case 0x13be: case 0x13c3:
		case 0x1452: case 0x1457: case 0x2647: case 0x2648:
		case 0x1411: case 0x141a: case 0x2788: case 0x27d3: case 0x278d: case 0x27d8: return 15;
		// Metal, bone and dragon chest.
		case 0x13ec: case 0x13ed: case 0x13bf: case 0x13c4:
		case 0x144f: case 0x1454: case 0x2641: case 0x2642:
		case 0x1415: case 0x1416: case 0x1c04: case 0x1c05: case 0x277d: case 0x27c8: return 25;
	}
	return 0;
}
