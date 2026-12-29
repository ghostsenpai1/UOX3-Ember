#include "uox3.h"
#include "AosResistance.h"
#include "magic.h"
#include "power.h"
#include "weight.h"
#include "cGuild.h"
#include "townregion.h"
#include "cRaces.h"
#include "cServerDefinitions.h"
#include "cMagic.h"
#include "skills.h"
#include "ssection.h"
#include "CJSMapping.h"
#include "cScript.h"
#include "cEffects.h"
#include "CPacketSend.h"
#include "classes.h"
#include "regions.h"
#include "combat.h"
#include "Dictionary.h"
#include "movement.h"
#include "scriptc.h"
#include "StringUtility.hpp"
#include "ObjectFactory.h"
#include <algorithm>
#include "osunique.hpp"
CMagic *Magic = nullptr;

static bool AosMagicRules()
{
	const auto serverData = cwmWorldState->ServerData();
	return AosResistance::RulesEnabled( serverData->ExpansionCoreShardEra(), serverData->ExpansionArmorCalculation() );
}

// Look up spell-names from dictionary-files
const MagicTable_st magic_table[] = {
	{ 593, (MAGIC_DEFN)&splClumsy },
	{ 594, (MAGIC_DEFN)&splCreateFood },
	{ 595, (MAGIC_DEFN)&splFeeblemind },
	{ 596, (MAGIC_DEFN)&splHeal },
	{ 597, (MAGIC_DEFN)&splMagicArrow },
	{ 598, (MAGIC_DEFN)&splNightSight },
	{ 599, (MAGIC_DEFN)&splReactiveArmor },
	{ 600, (MAGIC_DEFN)&splWeaken },
	{ 601, (MAGIC_DEFN)&splAgility },
	{ 602, (MAGIC_DEFN)&splCunning },
	{ 603, (MAGIC_DEFN)&splCure },
	{ 604, (MAGIC_DEFN)&splHarm },
	{ 605, (MAGIC_DEFN)&splMagicTrap },
	{ 606, (MAGIC_DEFN)&splMagicUntrap },
	{ 607, (MAGIC_DEFN)&splProtection },
	{ 608, (MAGIC_DEFN)&splStrength },
	{ 609, (MAGIC_DEFN)&splBless },
	{ 610, (MAGIC_DEFN)&splFireball },
	{ 611, (MAGIC_DEFN)&splMagicLock },
	{ 612, (MAGIC_DEFN)&splPoison },
	{ 613, (MAGIC_DEFN)&splTelekinesis },
	{ 614, (MAGIC_DEFN)&splTeleport },
	{ 615, (MAGIC_DEFN)&splUnlock },
	{ 616, (MAGIC_DEFN)&splWallOfStone },
	{ 617, (MAGIC_DEFN)&splArchCure },
	{ 618, (MAGIC_DEFN)&splArchProtection },
	{ 619, (MAGIC_DEFN)&splCurse },
	{ 620, (MAGIC_DEFN)&splFireField },
	{ 621, (MAGIC_DEFN)&splGreaterHeal },
	{ 622, (MAGIC_DEFN)&splLightning },
	{ 623, (MAGIC_DEFN)&splManaDrain },
	{ 624, (MAGIC_DEFN)&splRecall },
	{ 625, (MAGIC_DEFN)&splBladeSpirits },
	{ 626, (MAGIC_DEFN)&splDispelField },
	{ 627, (MAGIC_DEFN)&splIncognito },
	{ 628, (MAGIC_DEFN)&splMagicReflection },
	{ 629, (MAGIC_DEFN)&splMindBlast },
	{ 630, (MAGIC_DEFN)&splParalyze },
	{ 631, (MAGIC_DEFN)&splPoisonField },
	{ 632, (MAGIC_DEFN)&splSummonCreature },
	{ 633, (MAGIC_DEFN)&splDispel },
	{ 634, (MAGIC_DEFN)&splEnergyBolt },
	{ 635, (MAGIC_DEFN)&splExplosion },
	{ 636, (MAGIC_DEFN)&splInvisibility },
	{ 637, (MAGIC_DEFN)&splMark },
	{ 638, (MAGIC_DEFN)&splMassCurse },
	{ 639, (MAGIC_DEFN)&splParalyzeField },
	{ 640, (MAGIC_DEFN)&splReveal },
	{ 641, (MAGIC_DEFN)&splChainLightning },
	{ 642, (MAGIC_DEFN)&splEnergyField },
	{ 643, (MAGIC_DEFN)&splFlameStrike },
	{ 644, (MAGIC_DEFN)&splGateTravel },
	{ 645, (MAGIC_DEFN)&splManaVampire },
	{ 646, (MAGIC_DEFN)&splMassDispel },
	{ 647, (MAGIC_DEFN)&splMeteorSwarm },
	{ 648, (MAGIC_DEFN)&splPolymorph },
	{ 649, (MAGIC_DEFN)&splEarthquake },
	{ 650, (MAGIC_DEFN)&splEnergyVortex },
	{ 651, (MAGIC_DEFN)&splResurrection },
	{ 652, (MAGIC_DEFN)&splSummonAir },
	{ 653, (MAGIC_DEFN)&splSummonDaemon },
	{ 654, (MAGIC_DEFN)&splSummonEarth },
	{ 655, (MAGIC_DEFN)&splSummonFire },
	{ 656, (MAGIC_DEFN)&splSummonWater },
	{ 657, (MAGIC_DEFN)&splRandom },
	{ 658, (MAGIC_DEFN)&splNecro1 },
	{ 659, (MAGIC_DEFN)&splNecro2 },
	{ 660, (MAGIC_DEFN)&splNecro3 },
	{ 661, (MAGIC_DEFN)&splNecro4 },
	{ 662, (MAGIC_DEFN)&splNecro5 },
	{ 0, nullptr }
};

//o------------------------------------------------------------------------------------------------o
//|	Function	-	SpawnGate()
//| Date		-	17th September, 2001
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	It will construct 2 linked gates, one at srcX / srcY / srcZ and another at trgX / trgY / trgZ
//o------------------------------------------------------------------------------------------------o
void SpawnGate( CChar *caster, SI16 srcX, SI16 srcY, SI08 srcZ, UI08 srcWorld, SI16 trgX, SI16 trgY, SI08 trgZ, UI08 trgWorld, UI16 trgInstanceId )
{
	CItem *g1 = Items->CreateItem( nullptr, caster, 0x0F6C, 1, 0, OT_ITEM );
	if( ValidateObject( g1 ))
	{
		g1->SetDecayable( true );
		g1->SetType( IT_GATE );
		g1->SetLocation( srcX, srcY, srcZ, srcWorld, g1->GetInstanceId() );
		g1->SetDecayTime( cwmWorldState->ServerData()->BuildSystemTimeValue( tSERVER_GATE ));
		g1->SetDir( 1 );

		CItem *g2 = Items->CreateItem( nullptr, caster, 0x0F6C, 1, 0, OT_ITEM );
		if( ValidateObject( g2 ))
		{
			g2->SetDecayable( true );
			g2->SetType( IT_GATE );
			g2->SetLocation( trgX, trgY, trgZ, trgWorld, trgInstanceId );
			g2->SetDecayTime( cwmWorldState->ServerData()->BuildSystemTimeValue( tSERVER_GATE ));
			g2->SetDir( 1 );

			g2->SetTempVar( CITV_MOREX, g1->GetSerial() );
			g1->SetTempVar( CITV_MOREX, g2->GetSerial() );
		}
		else
		{
			g1->Delete();
		}
	}
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	FieldSpell()
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Creates rows of items for field spells like firewalls, wall of stone, etc
//o------------------------------------------------------------------------------------------------o
bool FieldSpell( CChar *caster, UI16 id, SI16 x, SI16 y, SI08 z, UI08 fieldDir, SI08 spellNum )
{
	SI16 fx[5], fy[5];
	if( fieldDir )
	{
		fx[0] = fx[1] = fx[2] = fx[3] = fx[4] = x;
		fy[0] = y - 1;
		fy[1] = y + 1;
		fy[2] = y - 2;
		fy[3] = y + 2;
		fy[4] = y;
	}
	else
	{
		fy[0] = fy[1] = fy[2] = fy[3] = fy[4] = y;
		fx[0] = x - 1;
		fx[1] = x + 1;
		fx[2] = x - 2;
		fx[3] = x + 2;
		fx[4] = x;
	}
	CItem *i = nullptr;
	UI08 worldNumber = caster->WorldNumber();
	UI16 instanceId = caster->GetInstanceId();
	for( UI08 j = 0; j < 5; ++j )
	{
		if( id != 0x0080 || ( id == 0x0080 && !Movement->CheckForCharacterAtXYZ( caster, fx[j], fy[j], z )))
		{
			// Don't allow field spells to be placed on top of blocking dynamic/static items
			if( Map->DoesDynamicBlock( fx[j], fy[j], z, worldNumber, instanceId, false, false, false, true ))
				continue;

			if( Map->DoesStaticBlock( fx[j], fy[j], z, worldNumber, false ))
				continue;

			// Don't allow field spells cast outside a house to appear inside the house
			CMultiObj *mMulti = FindMulti( fx[j], fy[j], z, worldNumber, instanceId );
			if( ValidateObject( mMulti ) && mMulti != caster->GetMultiObj() )
				continue;

			i = Items->CreateItem( nullptr, caster, id, 1, 0, OT_ITEM );
			if( i != nullptr )
			{
				i->SetDispellable( true );
				i->SetDecayable( true );

				// Duration of field item based on caster's Magery skill
				i->SetDecayTime( BuildTimeValue( static_cast<R64>( caster->GetSkill( MAGERY )) / 15.0 ));

				// If Poison Field, use average of caster's Magery and Poisoning skills
				if( spellNum == 39 ) // Poison Field
				{
					i->SetTempVar( CITV_MOREX, static_cast<UI16>(( caster->GetSkill( MAGERY ) + caster->GetSkill( POISONING )) / 2 ));
				}
				else
				{
					i->SetTempVar( CITV_MOREX, caster->GetSkill( MAGERY )); // remember casters magery skill for damage
				}

				// Store caster's serial in field item
				i->SetTempVar( CITV_MOREY, caster->GetSerial() );
				i->SetLocation( fx[j], fy[j], Map->Height( fx[j], fy[j], z, worldNumber, instanceId ));
				i->SetDir( 29 );
				i->SetMovable( 2 );

				// Don't save these temporary effect items!
				i->ShouldSave( false );

				CMagicStat temp = Magic->spells[spellNum].StaticEffect();
				if( temp.Effect() != INVALIDID )
				{
					Effects->PlayStaticAnimation( i, temp.Effect(), temp.Speed(), temp.Loop() );
				}
			}
		}
	}
	return true;
}

// Classic Magery spell execution (spells 1-64) is owned by data/js/magic/magery.js
// and per-spell effect scripts under data/js/magic/spells/*.js.
// These stubs remain only to keep the legacy spell table signatures intact.

bool splClumsy( [[maybe_unused]] CChar *caster, [[maybe_unused]] CChar *target, [[maybe_unused]] CChar *src, [[maybe_unused]] SI08 curSpell ) { return false; }
bool splCreateFood( [[maybe_unused]] CSocket *sock, [[maybe_unused]] CChar *caster, [[maybe_unused]] SI08 curSpell ) { return false; }
bool splFeeblemind( [[maybe_unused]] CChar *caster, [[maybe_unused]] CChar *target, [[maybe_unused]] CChar *src, [[maybe_unused]] SI08 curSpell ) { return false; }
bool splHeal( [[maybe_unused]] CChar *caster, [[maybe_unused]] CChar *target, [[maybe_unused]] CChar *src, [[maybe_unused]] SI08 curSpell ) { return false; }
bool splMagicArrow( [[maybe_unused]] CChar *caster, [[maybe_unused]] CChar *target, [[maybe_unused]] CChar *src, [[maybe_unused]] SI08 curSpell ) { return false; }
bool splNightSight( [[maybe_unused]] CChar *caster, [[maybe_unused]] CChar *target, [[maybe_unused]] CChar *src, [[maybe_unused]] SI08 curSpell ) { return false; }
bool splReactiveArmor( [[maybe_unused]] CChar *caster, [[maybe_unused]] CChar *target, [[maybe_unused]] CChar *src, [[maybe_unused]] SI08 curSpell ) { return false; }
bool splWeaken( [[maybe_unused]] CChar *caster, [[maybe_unused]] CChar *target, [[maybe_unused]] CChar *src, [[maybe_unused]] SI08 curSpell ) { return false; }
bool splAgility( [[maybe_unused]] CChar *caster, [[maybe_unused]] CChar *target, [[maybe_unused]] CChar *src, [[maybe_unused]] SI08 curSpell ) { return false; }
bool splCunning( [[maybe_unused]] CChar *caster, [[maybe_unused]] CChar *target, [[maybe_unused]] CChar *src, [[maybe_unused]] SI08 curSpell ) { return false; }
bool splCure( [[maybe_unused]] CChar *caster, [[maybe_unused]] CChar *target, [[maybe_unused]] CChar *src, [[maybe_unused]] SI08 curSpell ) { return false; }
bool splHarm( [[maybe_unused]] CChar *caster, [[maybe_unused]] CChar *target, [[maybe_unused]] CChar *src, [[maybe_unused]] SI08 curSpell ) { return false; }
bool splMagicTrap( [[maybe_unused]] CSocket *sock, [[maybe_unused]] CChar *caster, [[maybe_unused]] CItem *target, [[maybe_unused]] SI08 curSpell ) { return false; }
bool splMagicUntrap( [[maybe_unused]] CSocket *sock, [[maybe_unused]] CChar *caster, [[maybe_unused]] CItem *target, [[maybe_unused]] SI08 curSpell ) { return false; }
bool splProtection( [[maybe_unused]] CChar *caster, [[maybe_unused]] CChar *target, [[maybe_unused]] CChar *src, [[maybe_unused]] SI08 curSpell ) { return false; }
bool splStrength( [[maybe_unused]] CChar *caster, [[maybe_unused]] CChar *target, [[maybe_unused]] CChar *src, [[maybe_unused]] SI08 curSpell ) { return false; }
bool splBless( [[maybe_unused]] CChar *caster, [[maybe_unused]] CChar *target, [[maybe_unused]] CChar *src, [[maybe_unused]] SI08 curSpell ) { return false; }
bool splFireball( [[maybe_unused]] CChar *caster, [[maybe_unused]] CChar *target, [[maybe_unused]] CChar *src, [[maybe_unused]] SI08 curSpell ) { return false; }
bool splMagicLock( [[maybe_unused]] CSocket *sock, [[maybe_unused]] CChar *caster, [[maybe_unused]] CItem *target, [[maybe_unused]] SI08 curSpell ) { return false; }

//o------------------------------------------------------------------------------------------------o
//|	Function	-	CalculateMagicPoisonStrength()
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Calculate strength of magic poison based on caster and target
//o------------------------------------------------------------------------------------------------o
UI08 CalculateMagicPoisonStrength( CChar *caster, CChar *target, UI16 skillVal, bool checkDistance, UI08 spellCircle )
{
	// Default to Lesser Poison if caster is further than 2 tiles away from target
	UI08 poisonStrength = 1;

	// Check if caster is within 2 tiles of target
	if( !checkDistance || GetDist( caster, target ) <= 2 )
	{
		// Calculate poison strength based on average of caster's Magery and Poisoning skills
		if( skillVal == 0 )
		{
			skillVal = static_cast<UI16>(( caster->GetSkill( MAGERY ) + caster->GetSkill( POISONING )) / 2 );
		}
		if( skillVal >= 1000 ) // GM in both skills
		{
			// 5% chance of Deadly Poison if spellCircle is lower than 5, or always Deadly if spellCircle is 5
			if( spellCircle == 5 || RandomNum( 1, 100 ) <= 5 ) 
			{
				poisonStrength = 4; // Deadly Poison
			}
			else
			{
				poisonStrength = 3; // Greater Poison
			}
		}
		else if( skillVal > 701 )
		{
			poisonStrength = 3; // Greater Poison
		}
		else if( skillVal > 301 )
		{
			poisonStrength = 2; // Regular Poison
		}
	}

	// If target resists spell, reduce strength of poison
	if( Magic->CheckResist( caster, target, 3 ))
	{
		if( poisonStrength > 1 )
		{
			poisonStrength--;
		}
	}

	return poisonStrength;
}

bool splPoison( [[maybe_unused]] CChar *caster, [[maybe_unused]] CChar *target, [[maybe_unused]] CChar *src, [[maybe_unused]] SI08 curSpell ) { return false; }
bool splTelekinesis( [[maybe_unused]] CSocket *sock, [[maybe_unused]] CChar *caster, [[maybe_unused]] CItem *target, [[maybe_unused]] SI08 curSpell ) { return false; }
bool splTeleport( [[maybe_unused]] CSocket *sock, [[maybe_unused]] CChar *caster, [[maybe_unused]] SI16 x, [[maybe_unused]] SI16 y, [[maybe_unused]] SI08 z, [[maybe_unused]] SI08 curSpell ) { return false; }
bool splUnlock( [[maybe_unused]] CSocket *sock, [[maybe_unused]] CChar *caster, [[maybe_unused]] CItem *target, [[maybe_unused]] SI08 curSpell ) { return false; }
bool splWallOfStone( [[maybe_unused]] CSocket *sock, [[maybe_unused]] CChar *caster, [[maybe_unused]] UI08 fieldDir, [[maybe_unused]] SI16 x, [[maybe_unused]] SI16 y, [[maybe_unused]] SI08 z, [[maybe_unused]] SI08 curSpell ) { return false; }
bool splArchCure( [[maybe_unused]] CSocket *sock, [[maybe_unused]] CChar *caster, [[maybe_unused]] CChar *target, [[maybe_unused]] CChar *src, [[maybe_unused]] SI08 curSpell ) { return false; }
bool splArchProtection( [[maybe_unused]] CSocket *sock, [[maybe_unused]] CChar *caster, [[maybe_unused]] CChar *target, [[maybe_unused]] CChar *src, [[maybe_unused]] SI08 curSpell ) { return false; }
bool splCurse( [[maybe_unused]] CChar *caster, [[maybe_unused]] CChar *target, [[maybe_unused]] CChar *src, [[maybe_unused]] SI08 curSpell ) { return false; }
bool splFireField( [[maybe_unused]] CSocket *sock, [[maybe_unused]] CChar *caster, [[maybe_unused]] UI08 fieldDir, [[maybe_unused]] SI16 x, [[maybe_unused]] SI16 y, [[maybe_unused]] SI08 z, [[maybe_unused]] SI08 curSpell ) { return false; }
bool splGreaterHeal( [[maybe_unused]] CChar *caster, [[maybe_unused]] CChar *target, [[maybe_unused]] CChar *src, [[maybe_unused]] SI08 curSpell ) { return false; }
bool splLightning( [[maybe_unused]] CChar *caster, [[maybe_unused]] CChar *target, [[maybe_unused]] CChar *src, [[maybe_unused]] SI08 curSpell ) { return false; }
bool splManaDrain( [[maybe_unused]] CChar *caster, [[maybe_unused]] CChar *target, [[maybe_unused]] CChar *src, [[maybe_unused]] SI08 curSpell ) { return false; }
auto splRecall( [[maybe_unused]] CSocket *sock, [[maybe_unused]] CChar *caster, [[maybe_unused]] CItem *i, [[maybe_unused]] SI08 curSpell ) -> bool { return false; }
auto splBladeSpirits( [[maybe_unused]] CSocket *sock, [[maybe_unused]] CChar *caster, [[maybe_unused]] SI16 x, [[maybe_unused]] SI16 y, [[maybe_unused]] SI08 z, [[maybe_unused]] SI08 curSpell ) -> bool { return false; }
bool splDispelField( [[maybe_unused]] CSocket *sock, [[maybe_unused]] CChar *caster, [[maybe_unused]] SI08 curSpell ) { return false; }
bool splIncognito( [[maybe_unused]] CSocket *sock, [[maybe_unused]] CChar *caster, [[maybe_unused]] SI08 curSpell ) { return false; }
bool splMagicReflection( [[maybe_unused]] CSocket *sock, [[maybe_unused]] CChar *caster, [[maybe_unused]] SI08 curSpell ) { return false; }
bool splMindBlast( [[maybe_unused]] CChar *caster, [[maybe_unused]] CChar *target, [[maybe_unused]] CChar *src, [[maybe_unused]] SI08 curSpell ) { return false; }
bool splParalyze( [[maybe_unused]] CChar *caster, [[maybe_unused]] CChar *target, [[maybe_unused]] CChar *src, [[maybe_unused]] SI08 curSpell ) { return false; }
bool splPoisonField( [[maybe_unused]] CSocket *sock, [[maybe_unused]] CChar *caster, [[maybe_unused]] UI08 fieldDir, [[maybe_unused]] SI16 x, [[maybe_unused]] SI16 y, [[maybe_unused]] SI08 z, [[maybe_unused]] SI08 curSpell ) { return false; }
bool splSummonCreature( [[maybe_unused]] CSocket *sock, [[maybe_unused]] CChar *caster, [[maybe_unused]] SI16 x, [[maybe_unused]] SI16 y, [[maybe_unused]] SI08 z, [[maybe_unused]] SI08 curSpell ) { return false; }
bool splDispel( [[maybe_unused]] CChar *caster, [[maybe_unused]] CChar *target, [[maybe_unused]] CChar *src, [[maybe_unused]] SI08 curSpell ) { return false; }
bool splEnergyBolt( [[maybe_unused]] CChar *caster, [[maybe_unused]] CChar *target, [[maybe_unused]] CChar *src, [[maybe_unused]] SI08 curSpell ) { return false; }
bool splExplosion( [[maybe_unused]] CChar *caster, [[maybe_unused]] CChar *target, [[maybe_unused]] CChar *src, [[maybe_unused]] SI08 curSpell ) { return false; }
bool splInvisibility( [[maybe_unused]] CChar *caster, [[maybe_unused]] CChar *target, [[maybe_unused]] CChar *src, [[maybe_unused]] SI08 curSpell ) { return false; }
bool splMark( [[maybe_unused]] CSocket *sock, [[maybe_unused]] CChar *caster, [[maybe_unused]] CItem *i, [[maybe_unused]] SI08 curSpell ) { return false; }
bool splMassCurse( [[maybe_unused]] CSocket *sock, [[maybe_unused]] CChar *caster, [[maybe_unused]] CChar *target, [[maybe_unused]] CChar *src, [[maybe_unused]] SI08 curSpell ) { return false; }
bool splParalyzeField( [[maybe_unused]] CSocket *sock, [[maybe_unused]] CChar *caster, [[maybe_unused]] UI08 fieldDir, [[maybe_unused]] SI16 x, [[maybe_unused]] SI16 y, [[maybe_unused]] SI08 z, [[maybe_unused]] SI08 curSpell ) { return false; }
auto splReveal( [[maybe_unused]] CSocket *sock, [[maybe_unused]] CChar *caster, [[maybe_unused]] SI16 x, [[maybe_unused]] SI16 y, [[maybe_unused]] SI08 z, [[maybe_unused]] SI08 curSpell ) -> bool { return false; }
bool splChainLightning( [[maybe_unused]] CSocket *sock, [[maybe_unused]] CChar *caster, [[maybe_unused]] CChar *target, [[maybe_unused]] CChar *src, [[maybe_unused]] SI08 curSpell ) { return false; }
bool splEnergyField( [[maybe_unused]] CSocket *sock, [[maybe_unused]] CChar *caster, [[maybe_unused]] UI08 fieldDir, [[maybe_unused]] SI16 x, [[maybe_unused]] SI16 y, [[maybe_unused]] SI08 z, [[maybe_unused]] SI08 curSpell ) { return false; }
bool splFlameStrike( [[maybe_unused]] CChar *caster, [[maybe_unused]] CChar *target, [[maybe_unused]] CChar *src, [[maybe_unused]] SI08 curSpell ) { return false; }
bool splGateTravel( [[maybe_unused]] CSocket *sock, [[maybe_unused]] CChar *caster, [[maybe_unused]] CItem *i, [[maybe_unused]] SI08 curSpell ) { return false; }
bool splManaVampire( [[maybe_unused]] CChar *caster, [[maybe_unused]] CChar *target, [[maybe_unused]] CChar *src, [[maybe_unused]] SI08 curSpell ) { return false; }
bool splMassDispel( [[maybe_unused]] CSocket *sock, [[maybe_unused]] CChar *caster, [[maybe_unused]] CChar *target, [[maybe_unused]] CChar *src, [[maybe_unused]] SI08 curSpell ) { return false; }

//o------------------------------------------------------------------------------------------------o
//|	Function	-	AreaAffectSpell()
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Provides shared functionality for all area affect spells
//o------------------------------------------------------------------------------------------------o
auto AreaAffectSpell( CSocket *sock, CChar *caster, void (*trgFunc)( MAGIC_AREA_STUB_LIST ), SI08 curSpell ) -> bool
{
	SI16 x1, x2, y1, y2;
	SI08 z1, z2;
	x1 = x2 = y1 = y2 = z1 = z2 = 0;
	SI08 targCount = 0;
	UI16 i;
	std::vector<CChar *> targetList;

	Magic->BoxSpell( sock, caster, x1, x2, y1, y2, z1, z2 );

	for( auto &MapArea : MapRegion->PopulateList( caster ))
	{
		if( MapArea )
		{
			auto regChars = MapArea->GetCharList();
			for( const auto &tempChar : regChars->collection() )
			{
				if( ValidateObject( tempChar ) && tempChar->GetInstanceId() == caster->GetInstanceId() )
				{
					if( tempChar->GetX() >= x1 && tempChar->GetX() <= x2 && tempChar->GetY() >= y1 && tempChar->GetY() <= y2 &&
					   tempChar->GetZ() >= z1 && tempChar->GetZ() <= z2 && ( IsOnline(( *tempChar )) || tempChar->IsNpc() )) 
					  {
						if( tempChar == caster || LineOfSight( sock, caster, tempChar->GetX(), tempChar->GetY(), tempChar->GetZ(), WALLS_CHIMNEYS + DOORS + FLOORS_FLAT_ROOFING, false  ) || caster->IsGM() )
						{
							//Store target candidates in targetList
							targetList.push_back( tempChar );
							//trgFunc( caster, tempChar, curSpell, targCount );
						}
						else if( sock )
						{
							sock->SysMessage( 688 ); // You cannot see the target well.
						}
					}
				}
			}
		}
	}

	// Iterate through list of valid targets, do damage
	targCount = static_cast<SI08>( targetList.size() );
	for( i = 0; i < targetList.size(); ++i )
	{
		trgFunc( caster, targetList[i], curSpell, targCount );
	}

	return true;
}

bool splMeteorSwarm( [[maybe_unused]] CSocket *sock, [[maybe_unused]] CChar *caster, [[maybe_unused]] CChar *target, [[maybe_unused]] CChar *src, [[maybe_unused]] SI08 curSpell ) { return false; }
bool splPolymorph( [[maybe_unused]] CSocket *sock, [[maybe_unused]] CChar *caster, [[maybe_unused]] SI08 curSpell ) { return false; }
bool splEarthquake( [[maybe_unused]] CSocket *sock, [[maybe_unused]] CChar *caster, [[maybe_unused]] SI08 curSpell ) { return false; }
bool splEnergyVortex( [[maybe_unused]] CSocket *sock, [[maybe_unused]] CChar *caster, [[maybe_unused]] SI16 x, [[maybe_unused]] SI16 y, [[maybe_unused]] SI08 z, [[maybe_unused]] SI08 curSpell ) { return false; }
bool splResurrection( [[maybe_unused]] CChar *caster, [[maybe_unused]] CChar *target, [[maybe_unused]] CChar *src, [[maybe_unused]] SI08 curSpell ) { return false; }
bool splSummonAir( [[maybe_unused]] CSocket *sock, [[maybe_unused]] CChar *caster, [[maybe_unused]] SI08 curSpell ) { return false; }
bool splSummonDaemon( [[maybe_unused]] CSocket *sock, [[maybe_unused]] CChar *caster, [[maybe_unused]] SI08 curSpell ) { return false; }
bool splSummonEarth( [[maybe_unused]] CSocket *sock, [[maybe_unused]] CChar *caster, [[maybe_unused]] SI08 curSpell ) { return false; }
bool splSummonFire( [[maybe_unused]] CSocket *sock, [[maybe_unused]] CChar *caster, [[maybe_unused]] SI08 curSpell ) { return false; }
bool splSummonWater( [[maybe_unused]] CSocket *sock, [[maybe_unused]] CChar *caster, [[maybe_unused]] SI08 curSpell ) { return false; }

//o------------------------------------------------------------------------------------------------o
//|	Function	-	splRandom()
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Applies effects of Summon Monster spell (Summons random monster)
//o------------------------------------------------------------------------------------------------o
bool splRandom( CSocket *sock, CChar *caster, [[maybe_unused]] SI08 curSpell )
{
	if( caster->GetSkill( MAGERY ) <= 800 )
		return false;

	Magic->SummonMonster( sock, caster, 8, caster->GetX() + 1, caster->GetY() + 1, caster->GetZ() );
	return true;
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	splNecro1()
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	UNUSED
//o------------------------------------------------------------------------------------------------o
bool splNecro1( [[maybe_unused]] CChar *caster, [[maybe_unused]] CChar *target, [[maybe_unused]] CChar *src, [[maybe_unused]] SI08 curSpell )
{
	return true;
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	splNecro2()
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Applies effect of Necromantic summon spell (summons monster)
//o------------------------------------------------------------------------------------------------o
bool splNecro2( CSocket *sock, CChar *caster, [[maybe_unused]] SI08 curSpell )
{
	Magic->SummonMonster( sock, caster, 9, caster->GetX() +1, caster->GetY() +1, caster->GetZ() );
	return true;
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	splNecro3()
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	UNUSED
//o------------------------------------------------------------------------------------------------o
bool splNecro3( [[maybe_unused]] CChar *caster, [[maybe_unused]] CChar *target, [[maybe_unused]] CChar *src, [[maybe_unused]] SI08 curSpell )
{
	return true;
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	splNecro4()
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	UNUSED
//o------------------------------------------------------------------------------------------------o
bool splNecro4( [[maybe_unused]] CChar *caster, [[maybe_unused]] CChar *target, [[maybe_unused]] CChar *src, [[maybe_unused]] SI08 curSpell )
{
	return true;
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	splNecro5()
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	UNUSED
//o------------------------------------------------------------------------------------------------o
bool splNecro5( [[maybe_unused]] CChar *caster, [[maybe_unused]] CChar *target, [[maybe_unused]] CChar *src, [[maybe_unused]] SI08 curSpell )
{
	return true;
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	DiamondSpell()
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Casts field spell in the shape of a diamond
//o------------------------------------------------------------------------------------------------o
bool DiamondSpell( [[maybe_unused]] CSocket *sock, CChar *caster, UI16 id, SI16 x, SI16 y, SI08 z, UI08 length )
{
	SI32 j;
	SI16 fx[5], fy[5];
	SI16 yOffset = length;
	SI16 xOffset = length;

	fx[0] = -xOffset; fy[0] = 0;
	fx[1] = 0;		  fy[1] = yOffset;
	fx[2] = 0;		  fy[2] = -yOffset;
	fx[3] = xOffset;  fy[3] = 0;

	CItem *i			= nullptr;
	UI08 worldNumber = caster->WorldNumber();
	UI16 instanceId	= caster->GetInstanceId();
	for( j = 0; j < 4; ++j )	// Draw the corners of our diamond
	{
		i = Items->CreateItem( nullptr, caster, id, 1, 0, OT_ITEM );
		if( i != nullptr )
		{
			i->SetDispellable( true );
			i->SetDecayable( true );
			i->SetDecayTime( BuildTimeValue( static_cast<R64>( caster->GetSkill( MAGERY )) / 15.0 ));
			i->SetTempVar( CITV_MOREX, caster->GetSkill( MAGERY )); // remember casters magery skill for damage
			i->SetTempVar( CITV_MOREY, caster->GetSerial() );
			i->SetLocation( x + fx[j], y + fy[j], Map->Height( x + fx[j], y + fy[j], z, worldNumber, instanceId ));
			i->SetDir( 29 );
			i->SetMovable( 2 );
		}
	}
	for( j = -1; j < 2; j = j + 2 )
	{
		for( SI08 counter2 = -1; counter2 < 2; counter2 += 2 )
		{
			for( SI32 counter3 = 1; counter3 < yOffset; ++counter3 )
			{
				i = Items->CreateItem( nullptr, caster, id, 1, 0, OT_ITEM );
				if( i != nullptr )
				{
					i->SetDispellable( true );
					i->SetDecayable( true );
					i->SetDecayTime( BuildTimeValue( static_cast<R64>( caster->GetSkill( MAGERY )) / 15.0 ));
					i->SetTempVar( CITV_MOREX, caster->GetSkill( MAGERY )); // remember casters magery skill for damage
					i->SetTempVar( CITV_MOREY, caster->GetSerial() );
					const SI16 newX = x + counter2 * counter3;
					const SI16 newY = y + j * ( yOffset - counter3 );
					i->SetLocation( newX, newY, Map->Height( newX, newY, z, worldNumber, instanceId ));
					i->SetDir( 29 );
					i->SetMovable( 2 );
				}
			}
		}
	}
	return true;
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	SquareSpell()
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Casts field spell in the shape of a square
//o------------------------------------------------------------------------------------------------o
bool SquareSpell( [[maybe_unused]] CSocket *sock, CChar *caster, UI16 id, SI16 x, SI16 y, SI08 z, UI08 length )
{
	SI16 fx[5], fy[5];
	SI16 yOffset = length;
	SI16 xOffset = length;

	fx[0] = -xOffset;	fy[0] = xOffset;
	fx[1] = -yOffset;	fy[1] = yOffset;
	fx[2] = -xOffset;	fy[2] = xOffset;
	fx[3] = -yOffset;	fy[3] = yOffset;

	CItem *i = nullptr;
	UI08 worldNumber = caster->WorldNumber();
	UI16 instanceId = caster->GetInstanceId();
	for( UI08 j = 0; j < 4; ++j )	// Draw the corners of our diamond
	{
		for( SI32 counter = fx[j]; counter < fy[j]; ++counter )
		{
			i = Items->CreateItem( nullptr, caster, id, 1, 0, OT_ITEM );
			if( i != nullptr )
			{
				i->SetDispellable( true );
				i->SetDecayable( true );
				i->SetDecayTime( BuildTimeValue( static_cast<R64>( caster->GetSkill( MAGERY )) / 15.0 ));
				i->SetTempVar( CITV_MOREX, caster->GetSkill( MAGERY )); // remember casters magery skill for damage
				i->SetTempVar( CITV_MOREY, caster->GetSerial() );
				switch( j )
				{
					case 0:
					case 2:
						i->SetLocation( x + counter, y + (j - 1) * yOffset, Map->Height( x + counter, y + (j-1) * yOffset, z, worldNumber, instanceId ));
						break;
					case 1:
					case 3:
						i->SetLocation( x + (j-2 ) * xOffset, y + counter, Map->Height( x + (j-2 ) * xOffset, y + counter, z, worldNumber, instanceId ));
						break;
				}
				i->SetDir( 29 );
				i->SetMovable( 2 );
			}
		}
	}
	return true;
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	FloodSpell()
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Casts field spell in the shape of a filled square
//o------------------------------------------------------------------------------------------------o
bool FloodSpell( [[maybe_unused]] CSocket *sock, CChar *caster, UI16 id, SI16 x, SI16 y, SI08 z, UI08 length )
{
	SI16 yOffset = length;
	SI16 xOffset = length;

	SI16 maxX = x + xOffset;
	SI16 maxY = y + yOffset;
	SI16 minX = x - xOffset;
	SI16 minY = y - yOffset;

	UI08 worldNumber = caster->WorldNumber();
	UI16 instanceId = caster->GetInstanceId();
	for( SI32 counter1 = minX; counter1 <= maxX; ++counter1 )
	{
		for( SI32 counter2 = minY; counter2 <= maxY; ++counter2 )
		{
			CItem *i = Items->CreateItem( nullptr, caster, id, 1, 0, OT_ITEM );
			if( i != nullptr )
			{
				i->SetDispellable( true );
				i->SetDecayable( true );
				i->SetDecayTime( BuildTimeValue( static_cast<R64>( caster->GetSkill( MAGERY )) / 15.0 ));
				i->SetTempVar( CITV_MOREX, caster->GetSkill( MAGERY )); // remember casters magery skill for damage
				i->SetTempVar( CITV_MOREY, caster->GetSerial() );
				i->SetLocation( counter1, counter2, Map->Height( counter1, counter2, z, worldNumber, instanceId ));
				i->SetDir( 29 );
				i->SetMovable( 2 );
			}
		}
	}
	return true;
}
/////////////////////////////////////////////////////////////////
/// INDEX:
//              - misc magic functions
//              - NPCs casting spells related functions
//              - ITEMs magic powers related functions
//              - PCs casting spells related functions
/////////////////////////////////////////////////////////////////
/////////////////////////////////////////////////////////////////
/////////////////////////////////////////////////////////////////
/////// MISC MAGIC FUNCTIONS ////////////////////////////////////
/////////////////////////////////////////////////////////////////
/////////////////////////////////////////////////////////////////

// added constructor/destructor
CMagic::CMagic() : spellCount( 1 )
{
	spells.resize( 0 );
}

CMagic::~CMagic()
{
	// delete any allocations
	spells.clear();
}

//o------------------------------------------------------------------------------------------------o
//| Function    - CMagic::GetSpellBookConfig()
//o------------------------------------------------------------------------------------------------o
//| Purpose     - Returns the spell and scroll ranges represented by a spellbook.
//| Notes       - Book ranges can be configured with SPELLBOOKDATA in item DFNs.
//o------------------------------------------------------------------------------------------------o
SpellBookConfig CMagic::GetSpellBookConfig( const CItem *book ) const
{
	SpellBookConfig config = { 0, 0, 0, false };
	if( !ValidateObject( book ))
		return config;

	if( book->GetSpellBookFirstSpell() > 0 && book->GetSpellBookSpellCount() > 0 && book->GetSpellBookSpellCount() <= 96 )
	{
		config.firstSpell = book->GetSpellBookFirstSpell();
		config.spellCount = book->GetSpellBookSpellCount();
		config.firstScroll = book->GetSpellBookFirstScroll();
		config.valid = true;
		return config;
	}

	switch( book->GetType() )
	{
		case IT_SPELLBOOK:
			return { 1, 64, 0x1F2D, true };
		default:
			return config;
	}
}

CItem *CMagic::FindSpellBook( CChar *character, SI32 spellNum ) const
{
	if( !ValidateObject( character ))
		return nullptr;

	auto matchesSpell = [this, spellNum]( CItem *book )
	{
		auto bookConfig = GetSpellBookConfig( book );
		return bookConfig.valid && ( spellNum < 0 ||
			( spellNum >= bookConfig.firstSpell && spellNum < bookConfig.firstSpell + bookConfig.spellCount ));
	};

	CItem *rightHand = character->GetItemAtLayer( IL_RIGHTHAND );
	if( ValidateObject( rightHand ) && matchesSpell( rightHand ))
		return rightHand;

	CItem *leftHand = character->GetItemAtLayer( IL_LEFTHAND );
	if( ValidateObject( leftHand ) && matchesSpell( leftHand ))
		return leftHand;

	CItem *backpack = character->GetPackItem();
	if( !ValidateObject( backpack ))
		return nullptr;

	for( const auto &packItem : backpack->GetContainsList()->collection() )
	{
		if( ValidateObject( packItem ) && matchesSpell( packItem ))
			return packItem;
	}

	return nullptr;
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	CMagic::HasSpell()
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Checks if given spellbook contains specific spell
//o------------------------------------------------------------------------------------------------o
bool CMagic::HasSpell( CItem *book, SI32 spellNum )
{
	if( !ValidateObject( book ))
		return false;

	auto bookConfig = GetSpellBookConfig( book );
	if( !bookConfig.valid || spellNum < bookConfig.firstSpell || spellNum >= bookConfig.firstSpell + bookConfig.spellCount )
	{
#if defined( UOX_DEBUG_MODE )
		Console.Print( oldstrutil::format( "ERROR: HasSpell: SpellNum=%d is out of range for BookType=%d", spellNum, book->GetType() ));
#endif
		return false;
	}

	spellNum -= bookConfig.firstSpell - 1;

	// Determine which word and bit to check
	UI32 wordNum = ( spellNum - 1 ) / 32;  // Adjust for 0-based indexing
	UI32 bitNum = ( spellNum - 1 ) % 32;  // Calculate the bit index within the word

	if( wordNum >= 3 )  // you only have up to 3 32-bit words for spells
	{
		return false;
	}

	UI32 sourceAmount = book->GetSpell( static_cast<UI08>( wordNum ));
	UI32 flagToCheck = 1 << bitNum;

	return (( sourceAmount & flagToCheck ) == flagToCheck );
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	AddSpell()
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Adds specific spell to given spellbook
//o------------------------------------------------------------------------------------------------o
void CMagic::AddSpell( CItem *book, SI32 spellNum )
{
	// Check for script triggers
	std::vector<UI16> scriptTriggers = book->GetScriptTriggers();
	for( auto scriptTrig : scriptTriggers )
	{
		cScript *toExecute = JSMapping->GetScript( scriptTrig );
		if( toExecute != nullptr )
		{
			// If script returns false/0, prevent addition of spell to spellbook
			if( toExecute->OnSpellGain( book, spellNum ) == 0 )
			{
				return;
			}
		}
	}

	if( !ValidateObject( book ))
		return;

	auto bookConfig = GetSpellBookConfig( book );
	if( !bookConfig.valid || spellNum < bookConfig.firstSpell || spellNum >= bookConfig.firstSpell + bookConfig.spellCount )
	{
#if defined( UOX_DEBUG_MODE )
		Console.Print( oldstrutil::format( "ERROR: AddSpell: SpellNum=%d is out of range for BookType=%d", spellNum, book->GetType() ));
#endif
		return;
	}

	spellNum -= bookConfig.firstSpell - 1;

	// Calculate word and bit position
	UI32 wordNum = ( spellNum - 1 ) / 32;  // Adjust for 0-based indexing
	UI32 bitNum = ( spellNum - 1 ) % 32;  // Calculate the bit index within the word

	if( wordNum < 3 ) // Ensure valid word index
	{
		UI32 flagToSet = 1 << bitNum;

		// Retrieve current spells and update
		UI32 targAmount = book->GetSpell( static_cast<UI08>( wordNum )) | flagToSet;
		book->SetSpell( static_cast<UI08>( wordNum ), targAmount );
#if defined( UOX_DEBUG_MODE )
		Console.Print( oldstrutil::format( "DEBUG: AddSpell: Successfully added SpellNum=%d to BookType=%d", spellNum, book->GetType() ));
#endif
	}
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	CMagic::RemoveSpell()
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Removes specific spell from given spellbook
//o------------------------------------------------------------------------------------------------o
void CMagic::RemoveSpell( CItem *book, SI32 spellNum )
{
	std::vector<UI16> scriptTriggers = book->GetScriptTriggers();
	for( auto scriptTrig : scriptTriggers )
	{
		cScript *toExecute = JSMapping->GetScript( scriptTrig );
		if( toExecute != nullptr )
		{
			// If script returns false/0, prevent removal of spell from spellbook
			if( toExecute->OnSpellLoss( book, spellNum ) == 0 )
			{
				return;
			}
		}
	}

	if( !ValidateObject( book ))
		return;

	auto bookConfig = GetSpellBookConfig( book );
	if( !bookConfig.valid || spellNum < bookConfig.firstSpell || spellNum >= bookConfig.firstSpell + bookConfig.spellCount )
		return;

	spellNum -= bookConfig.firstSpell - 1;
	UI32 wordNum = ( spellNum - 1 ) / 32;
	if( wordNum < 3 )
	{
		UI32 bitNum		= ( spellNum - 1 ) % 32;
		UI32 flagToSet	= 1 << bitNum;
		UI32 flagMask	= 0xFFFFFFFF;
		UI32 targAmount;
		flagMask ^= flagToSet;
		targAmount = ( book->GetSpell( static_cast<UI08>( wordNum )) & flagMask );
		book->SetSpell( static_cast<UI08>( wordNum ), targAmount );
	}
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	CMagic::SpellBook()
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Opens the spellbook and displays all spells a character has in his book
//o------------------------------------------------------------------------------------------------o
void CMagic::SpellBook( CSocket *mSock )
{
	SERIAL serial		= ( mSock->GetDWord( 1 ) & 0x7FFFFFFF );
	CChar *mChar		= mSock->CurrcharObj();
	CItem *spellBook	= CalcItemObjFromSer( serial );

	// A direct open supplies the spellbook serial, so use that exact book. Macros do not
	// identify a book, so find the first equipped or top-level backpack spellbook instead.
	if( !ValidateObject( spellBook ))
	{
		spellBook = FindSpellBook( mChar );
	}

	if( !ValidateObject( spellBook )) // Still no book found
	{
		mSock->SysMessage( 692 ); // You have no spellbook upon you!
		return;
	}

	CItem *pack = mChar->GetPackItem();
	if( spellBook->GetCont() != mChar && spellBook->GetCont() != pack )
	{
		mSock->SysMessage( 403 ); // If you wish to open a spellbook, it must be equipped or in your main backpack.
		return;
	}

	auto bookConfig = GetSpellBookConfig( spellBook );
	if( !bookConfig.valid )
	{
		mSock->SysMessage( 692 ); // You have no spellbook upon you!
		return;
	}
	SI32 startSpell = bookConfig.firstSpell;
	SI32 endSpell = startSpell + bookConfig.spellCount - 1;

	std::vector<UI08> spellsList( bookConfig.spellCount, 0 );

	// Populate spellsList with proper indexing
	for( int spellID = startSpell; spellID <= endSpell; ++spellID )
	{
		if( HasSpell( spellBook, spellID ))
		{
			spellsList[spellID - startSpell] = 1;
		}
	}

	// Send the spellbook to the client
	CPDrawContainer sbStart( *spellBook );
	sbStart.Model( 0xFFFF );
	if( mSock->ClientType() >= CV_HS2D && mSock->ClientVerShort() >= CVS_7090 )
	{
		sbStart.ContType( 0x7D );
	}
	mSock->Send( &sbStart );

	// Support for new Client Spellbook
	CPNewSpellBook ourBook( *spellBook );
	if( ourBook.ClientCanReceive( mSock ))
	{
		mSock->Send( &ourBook );
		return;
	}

	// Fallback logic for older clients
	UI16 spellsInBook = 0;
	for( int i = 0; i < ( endSpell - startSpell + 1 ); ++i )
	{
		if( spellsList[i] )
		{
			++spellsInBook;
		}
	}

	if( spellsInBook > 0 )
	{
		CPItemsInContainer mItems;
		if( mSock->ClientVerShort() >= CVS_6017 )
		{
			mItems.UOKRFlag( true );
		}
		mItems.NumberOfItems( spellsInBook );
		UI16 runningCounter = 0;
		const SERIAL containerSerial = spellBook->GetSerial();

		for( int i = 0; i < ( endSpell - startSpell + 1 ); ++i )
		{
			if( spellsList[i] )
			{
				const SI32 spellNumber = startSpell + i;
				// Legacy clients expect a zero-based pseudo-item serial and the actual spell ID as its amount.
				mItems.Add( runningCounter++, 0x41000000 + i, containerSerial, static_cast<UI08>( spellNumber ));
			}
		}
		mSock->Send( &mItems );
	}
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	CMagic::GateCollision()
//|	Changes		-	collision dir
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Used when a PLAYER passes through a gate.  Takes the player
//|						to the other side of the gate-link.
//o------------------------------------------------------------------------------------------------o
auto CMagic::GateCollision( CSocket *mSock, CChar *mChar, CItem *itemCheck, ItemTypes type ) -> void
{
	if( type == IT_GATE )
	{
		if( !mChar->IsNpc() )
		{
			// Let the script decide whether a faction objective blocks gate travel.
			if( cwmWorldState->ServerData()->FactionSystemEnabled() && mChar->GetFactionID() != 0 )
			{
				auto script = JSMapping->GetScript( static_cast<UI16>( 7511 ));
				if( script != nullptr && script->OnFactionTravel( mChar ) == 0 ) return;
			}
			auto otherGate = CalcItemObjFromSer( itemCheck->GetTempVar( CITV_MOREX ));
			if(  ValidateObject( otherGate ))
			{
				SI08 dirOffset = 0;
				if( mChar->GetDir() < SOUTH )
				{
					dirOffset = 1;
				}
				else
				{
					dirOffset = -1;
				}
				if( otherGate->WorldNumber() != mChar->WorldNumber() )
				{
					mChar->SetLocation( otherGate->GetX() + dirOffset, otherGate->GetY(), otherGate->GetZ(), otherGate->WorldNumber(), otherGate->GetInstanceId() );
					SendMapChange( mChar->WorldNumber(), mSock, false );
				}
				else
				{
					mChar->SetLocation( otherGate->GetX() + dirOffset, otherGate->GetY(), otherGate->GetZ(), otherGate->WorldNumber(), otherGate->GetInstanceId() );
				}
				
				// Teleport player's followers too
				auto myFollowers = mChar->GetFollowerList();
				for( const auto &myFollower : myFollowers->collection() )
				{
					if( ValidateObject( myFollower ))
					{
						if( !myFollower->GetMounted() && myFollower->GetOwnerObj() == mChar )
						{
							if( myFollower->GetNpcWander() == WT_FOLLOW && ObjInOldRange( mChar, myFollower, DIST_CMDRANGE ))
							{
								myFollower->SetLocation( mChar );
							}
						}
					}
				}
				Effects->PlaySound( mSock, 0x01FE, true );
				Effects->PlayStaticAnimation( mChar, 0x372A, 0x09, 0x06 );
			}
		}
	}
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	CMagic::SummonMonster()
//|	Changes		-	May 4th, 2000 - made function general words PC's and NPC's
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Summon a monster (dispellable with DISPEL).
//o------------------------------------------------------------------------------------------------o
void CMagic::SummonMonster( CSocket *s, CChar *caster, UI16 id, SI16 x, SI16 y, SI08 z )
{
	bool validSocket = ( s != nullptr );
	if( validSocket )
	{
		caster = s->CurrcharObj();
	}
	else
	{	// Since caster will determine who is casting the spell... get a socket for players to see animations and hear effects
		if( caster->IsNpc() && !caster->GetTarg()->IsNpc() )
		{
			s = caster->GetTarg()->GetSocket();
		}
	}

	UI08 maxControlSlots = cwmWorldState->ServerData()->MaxControlSlots();
	UI08 maxFollowers = cwmWorldState->ServerData()->MaxFollowers();
	UI08 controlSlotsUsed = caster->GetControlSlotsUsed();
	UI08 followerCount = static_cast<UI08>( caster->GetFollowerList()->Num() );

	CChar *newChar=nullptr;

	switch( id )
	{
		case 0:	// summon monster
		{
			newChar = Npcs->CreateRandomNPC( "10000" );
			if( !ValidateObject( newChar ))
			{
				if( validSocket )
				{
					s->SysMessage( 694 ); // Contact your shard op to setup the summon list!
				}
				return;
			}

			if( maxControlSlots > 0 )
			{
				if( controlSlotsUsed + newChar->GetControlSlots() > maxControlSlots )
				{
					newChar->Delete();
					if( validSocket )
					{
						s->SysMessage( 2390 ); // That would exceed your maximum pet control slots.
					}
					return;
				}
			}
			else if( maxFollowers > 0 && followerCount >= maxFollowers )
			{
				newChar->Delete();
				if( validSocket )
				{
					s->SysMessage( 2346, maxFollowers ); // You can maximum have %i pets / followers active at the same time.
				}
				return;
			}

			if( Magic->spells[40].Effect() != INVALIDID )
			{
				Effects->PlaySound( newChar, Magic->spells[40].Effect() );
			}

			CMagicStat temp = Magic->spells[40].StaticEffect();
			if( temp.Effect() != INVALIDID )
			{
				Magic->DoStaticEffect( newChar, 40 );
			}

			newChar->SetOwner( caster );
			caster->SetControlSlotsUsed( std::clamp( controlSlotsUsed + newChar->GetControlSlots(), 0, 255 ));
			newChar->SetTimer( tNPC_SUMMONTIME, BuildTimeValue( static_cast<R64>( caster->GetSkill( MAGERY )) / 5.0 ));
			newChar->SetLocation( caster );
			Effects->PlayCharacterAnimation( newChar, ACT_SPELL_AREA, 0, 7 ); // 0x11, used to be 0x0C
			newChar->SetFTarg( caster );
			newChar->SetNpcWander( WT_FOLLOW );
			newChar->SetDispellable( true );
			if( validSocket )
			{
				s->SysMessage( 695 ); // Your pet beings are following you.
			}
			return;
		}
		case 1: // Energy Vortex
			Effects->PlaySound( s, 0x0216, true ); // EV
			newChar = Npcs->CreateNPCxyz( "energyvortex-summon", 0, 0, 0, caster->WorldNumber(), caster->GetInstanceId() );
			break;
		case 2: // Air Elemental
			Effects->PlaySound( s, 0x0217, true ); // AE
			newChar = Npcs->CreateNPCxyz( "airele-summon", 0, 0, 0, caster->WorldNumber(), caster->GetInstanceId() );
			break;
		case 3: //Earth Elemental
			Effects->PlaySound( s, 0x0217, true );
			newChar = Npcs->CreateNPCxyz( "earthele-summon", 0, 0, 0, caster->WorldNumber(), caster->GetInstanceId() );
			break;
		case 4: //Fire Elemental
			Effects->PlaySound( s, 0x0217, true );
			newChar = Npcs->CreateNPCxyz( "firele-summon", 0, 0, 0, caster->WorldNumber(), caster->GetInstanceId() );
			break;
		case 5: //Water Elemental
			Effects->PlaySound( s, 0x0217, true );
			newChar = Npcs->CreateNPCxyz( "waterele-summon", 0, 0, 0, caster->WorldNumber(), caster->GetInstanceId() );
			break;
		case 6: //Blade Spirits
			Effects->PlaySound( s, 0x0212, true ); // I don't know if this is the right effect...
			newChar = Npcs->CreateNPCxyz( "bladespirit-summon", 0, 0, 0, caster->WorldNumber(), caster->GetInstanceId() );
			break;
		case 7: // Daemon
			Effects->PlaySound( s, 0x0216, true );
			newChar = Npcs->CreateNPCxyz( "daemon-summon", 0, 0, 0, caster->WorldNumber(), caster->GetInstanceId() );
			break;
		case 8: // Dupre The Hero
			Effects->PlaySound( s, 0x0246, true );
			newChar = Npcs->CreateNPCxyz( "dupre-summon", 0, 0, 0, caster->WorldNumber(), caster->GetInstanceId() );
			break;
		case 9: // Black Night
			Effects->PlaySound( s, 0x0216, true );
			newChar = Npcs->CreateNPCxyz( "blacknight-summon", 0, 0, 0, caster->WorldNumber(), caster->GetInstanceId() );
			break;
		default:
			Effects->PlaySound( s, 0x0215, true );
	}

	if( !ValidateObject( newChar ))
		return;

	if( maxControlSlots > 0 )
	{
		if( controlSlotsUsed + newChar->GetControlSlots() > maxControlSlots )
		{
			newChar->Delete();
			if( validSocket )
			{
				s->SysMessage( 2390 ); // That would exceed your maximum pet control slots.
			}
			return;
		}
	}
	else if( maxFollowers > 0 && followerCount >= maxFollowers )
	{
		newChar->Delete();
		if( validSocket )
		{
			s->SysMessage( 2346, maxFollowers ); // You can maximum have %i pets / followers active at the same time.
		}
		return;
	}

	newChar->SetDispellable( true );

	// pc's don't own BS/EV, NPCs do
	if( caster->IsNpc() || ( id != 1 && id != 6 ))
	{
		newChar->SetOwner( caster );
		if( !caster->IsNpc() )
		{
			// Update control slots used
			caster->SetControlSlotsUsed( std::clamp(controlSlotsUsed + newChar->GetControlSlots(), 0, 255) );
		}
	}

	if( x == 0 )
	{
		newChar->SetLocation( caster->GetX()-1, caster->GetY(), caster->GetZ() );
	}
	else
	{
		if( Map->ValidSpawnLocation( x, y, z, caster->WorldNumber(), caster->GetInstanceId() ))
		{
			newChar->SetLocation( x, y, z );
		}
		else
		{
			newChar->SetLocation( caster->GetX()-1, caster->GetY(), caster->GetZ() );
		}
	}

	newChar->SetSpDelay( 10 );
	newChar->SetTimer( tNPC_SUMMONTIME, BuildTimeValue( static_cast<R64>( caster->GetSkill( MAGERY )) / 5.0 ));
	Effects->PlayCharacterAnimation( newChar, ACT_SPELL_AREA, 0, 7 ); // 0x11, used to be 0x0C
	// (9/99) - added the chance to make the monster attack
	// the person you targeted ( if you targeted a char, naturally :) )
	CChar *i = nullptr;
	if( !caster->IsNpc() && s != nullptr )
	{
		if( s->GetDWord( 7 ) != INVALIDSERIAL )
		{
			i = CalcCharObjFromSer( s->GetDWord( 7 ));
			if( !ValidateObject( i ))
				return;
		}
	}
	else
	{
		i = caster->GetTarg();
	}
	Combat->AttackTarget( newChar, i );
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	CMagic::CheckBook()
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Check if the spell is memorized into the spellbook.
//o------------------------------------------------------------------------------------------------o
bool CMagic::CheckBook( int circle, int spellOffset, CItem* book )
{
	if( !ValidateObject( book ))
	{
	   // Console.Error("CheckBook: Invalid book object provided.");
		return false;
	}

	auto bookConfig = GetSpellBookConfig( book );
	if( !bookConfig.valid )
		return false;

	SI32 spellNum = (( circle - 1 ) * 8 ) + spellOffset + bookConfig.firstSpell;
	if( spellNum < bookConfig.firstSpell || spellNum >= bookConfig.firstSpell + bookConfig.spellCount )
	{
#if defined( UOX_DEBUG_MODE )
		Console.Error( oldstrutil::format( "ERROR: CheckBook: SpellNum=%d is out of range for BookType=%d", spellNum, book->GetType() ));
#endif
		return false;
	}

	bool result = HasSpell( book, spellNum );
	return result;
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	CMagic::CheckMana()
//|	Changes		-	to use spells[] array.
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Check if character has enough mana to cast spell
//o------------------------------------------------------------------------------------------------o
bool CMagic::CheckMana( CChar *s, SI32 num )
{
	if( !ValidateObject( s ))
		return true;

	if( s->NoNeedMana() )
		return true;

	if( s->GetMana() >= AosResistance::SpellManaCost( *s, spells[num].Mana() ))
	{
		return true;
	}
	else
	{
		CSocket *p = s->GetSocket();
		if( p != nullptr )
		{
			p->SysMessage( 696 ); // You have insufficient mana to cast that spell.
		}
	}
	return false;
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	CMagic::CheckStamina()
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Check if character has enough stamina to cast spell
//o------------------------------------------------------------------------------------------------o
bool CMagic::CheckStamina( CChar *s, SI32 num )
{
	if( !ValidateObject( s ))
		return true;

	if( s->NoNeedMana() )
		return true;

	if( s->GetStamina() >= spells[num].Stamina() )
	{
		return true;
	}
	else
	{
		CSocket *p = s->GetSocket();
		if( p != nullptr )
		{
			p->SysMessage( 697 ); // You have insufficient stamina to cast that spell.
		}
	}
	return false;
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	CMagic::CheckHealth()
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Check if character has enough health to cast spell
//o------------------------------------------------------------------------------------------------o
bool CMagic::CheckHealth( CChar *s, SI32 num )
{
	if( !ValidateObject( s ))
		return true;

	if( s->NoNeedMana() )
		return true;

	if( spells[num].Health() == 0 )
		return true;

	if( spells[num].Health() > 0 )
	{
		if( s->GetHP() >= spells[num].Health() )
			return true;
	}
	else
	{
		return true;
	}
	CSocket *p = s->GetSocket();
	if( p != nullptr )
	{
		p->SysMessage( 698 ); // You have insufficient health to cast that spell.
	}
	return false;
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	CMagic::SubtractMana()
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Subtract the required mana from character's mana reserve
//o------------------------------------------------------------------------------------------------o
void CMagic::SubtractMana( CChar *s, SI32 mana)
{
	if( s->NoNeedMana() )
		return;

	s->SetMana( s->GetMana() - mana );
	if( s->GetMana() < 0 )
	{
		s->SetMana( 0 );
	}
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	CMagic::SubtractStamina()
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Subtract the required stmina from character's stamina reserve
//o------------------------------------------------------------------------------------------------o
void CMagic::SubtractStamina( CChar *s, SI32 stamina )
{
	if( s->NoNeedMana() )
		return;

	s->SetStamina( s->GetStamina() - stamina );
	if( s->GetStamina() == -1 )
	{
		s->SetStamina( 0 );
	}
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	CMagic::SubtractHealth()
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Subtract the required health from character's stamina reserve
//o------------------------------------------------------------------------------------------------o
void CMagic::SubtractHealth( CChar *s, SI32 health, SI32 spellNum )
{
	if( s->NoNeedMana() || spells[spellNum].Health() == 0 )
		return;

	if( spells[spellNum].Health() < 0 )
	{
		if( abs( spells[spellNum].Health() * health ) > s->GetHP() )
		{
			s->SetHP( 0 );
		}
		else
		{
			s->IncHP( spells[spellNum].Health() * health );
		}
	}
	else
	{
		s->IncHP( -health );
	}
	if( s->GetHP() < 0 )
	{
		s->SetHP( 0 );
	}
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	CMagic::CheckMagicReflect()
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Check if character is protected by MagicReflect.
//|						If yes, remove the protection and do visual effect.
//|						However, don't touch the protection if character is permanently protected
//o------------------------------------------------------------------------------------------------o
bool CMagic::CheckMagicReflect( CChar *i )
{
	if( i->IsTempReflected() && !AosMagicRules() )
	{
		// Is character temporarily protected by a magic reflect spell?
		i->SetTempReflected( false );
		Effects->PlayStaticAnimation( i, 0x373A, 0, 15 );
		return true;
	}
	else if( i->IsPermReflected() )
	{
		// Is character permanently protected by a magic reflect spell?
		Effects->PlayStaticAnimation( i, 0x373A, 0, 15 );
		return true;
	}
	return false;
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	CMagic::CheckResist()
//|	Changes		-	to add EV.INT. check
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Check character's magic resistance.
//o------------------------------------------------------------------------------------------------o
bool CMagic::CheckResist( CChar *attacker, CChar *defender, SI32 circle )
{
	bool i = Skills->CheckSkill( defender, MAGICRESISTANCE, 80 * circle, 800 + ( 80 * circle ));
	CSocket *s = nullptr;
	if( ValidateObject( attacker ))
	{
		// Check what is higher between user's normal resistchance and a fallback value
		// To ensure user always has a chance of resisting, however small (except at resist-skill 0 )
		auto defenderMagicResist = defender->GetSkill( MAGICRESISTANCE );
		auto raceMagicResist = Races->Race( defender->GetRace() )->MagicResistance();
		SI16 defaultChance = ( defenderMagicResist + static_cast<UI16>( raceMagicResist * 10 )) / 5;
		SI16 resistChance = ( defenderMagicResist + static_cast<UI16>( raceMagicResist * 10 )) - ((( attacker->GetSkill( MAGERY ) - 20 ) / 5 ) + ( circle * 5 ));
		if( defaultChance > resistChance )
		{
			resistChance = defaultChance;
		}

		if( RandomNum( 1, 100 ) < resistChance / 10 )
		{
			s = defender->GetSocket();
			if( s != nullptr )
			{
				s->SysMessage( 699 ); // You feel yourself resisting magical energy!
			}
			i = true;
		}
		else
		{
			i = false;
		}
	}
	else
	{
		if( i )
		{
			s = defender->GetSocket();
			if( s != nullptr )
			{
				s->SysMessage( 699 ); // You feel yourself resisting magical energy!
			}
		}
	}
	return i;
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	CMagic::CheckResist()
//|	Changes		-	to add EV.INT. check
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Check character's magic resistance.
//o------------------------------------------------------------------------------------------------o
bool CMagic::CheckResist( SI16 resistDifficulty, CChar *defender, SI32 circle )
{
	bool i = Skills->CheckSkill( defender, MAGICRESISTANCE, 80 * circle, 800 + ( 80 * circle ));
	CSocket *s = nullptr;
	
	// Calculate chance of resisting the magic effect based on defender's magic resistance vs the resistDifficulty
	auto defenderMagicResist = defender->GetSkill( MAGICRESISTANCE );
	auto raceMagicResist = Races->Race( defender->GetRace() )->MagicResistance();
	SI16 defaultChance = ( defenderMagicResist + static_cast<UI16>( raceMagicResist * 10 )) / 5;
	SI16 resistChance = ( defenderMagicResist + static_cast<UI16>( raceMagicResist * 10 )) - ((( resistDifficulty - 20 ) / 5 ) + ( circle * 5 ));

	if( defaultChance > resistChance )
	{
		resistChance = defaultChance;
	}

	if( RandomNum( 1, 100 ) < resistChance / 10 )
	{
		s = defender->GetSocket();
		if( s != nullptr )
		{
			s->SysMessage( 699 ); // You feel yourself resisting magical energy!
		}
		i = true;
	}
	else
	{
		i = false;
	}

	return i;
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	CalcSpellDamageMod()
//|	Date		-	November 7th 2011
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Calculate Spell Damage after skill-modifiers
//o------------------------------------------------------------------------------------------------o
SI16 CalcSpellDamageMod( CChar *caster, CChar *target, SI16 spellDamage, bool spellResisted )
{
	if( AosMagicRules() && ValidateObject( caster ))
	{
		const SI32 inscribe = caster->GetSkill( INSCRIPTION );
		const SI32 bonus = ( inscribe + 1000 * ( inscribe / 1000 )) / 200 + caster->GetIntelligence() / 10;
		const SI32 evalScale = 30 + 9 * caster->GetSkill( EVALUATINGINTEL ) / 100;
		return static_cast<SI16>( std::clamp<SI32>( static_cast<SI32>( static_cast<SI64>( spellDamage ) * ( 100 + bonus ) * evalScale / 10000 ), 0, 32767 ));
	}
	// Randomize in upper-half of damage range for some variety
	spellDamage = HalfRandomNum( spellDamage );

	// If spell was resisted, halve damage
	if( spellResisted )
	{
		spellDamage = static_cast<SI16>( std::round( spellDamage / 2 ));
	}

	// Add damage bonus/penalty based on attacker's EVALINT vs defender's MAGICRESISTANCE
	UI16 casterEval = caster->GetSkill( EVALUATINGINTEL ) / 10;

	auto targetMagicResist = static_cast<UI16>( target->GetSkill( MAGICRESISTANCE ) / 10 );
	auto raceMagicResist = static_cast<UI16>( Races->Race( target->GetRace() )->MagicResistance() );
	if( targetMagicResist + raceMagicResist > casterEval )
	{
		spellDamage *= ( static_cast<SI16>((( casterEval - ( targetMagicResist + raceMagicResist )) / 200.0f )) + 1 );
	}
	else
	{
		spellDamage *= ( static_cast<SI16>((( casterEval - ( targetMagicResist + raceMagicResist )) / 500.0f )) + 1 );
	}

	// Randomize some more to get broader min/max damage values
	SI32 i = RandomNum( 0, 4 );
	if( i <= 2 )
	{
		spellDamage = std::round( RandomNum( static_cast<SI16>( HalfRandomNum( spellDamage ) / 2 ), spellDamage ));
	}
	else if( i == 3 )
	{
		spellDamage = std::round( HalfRandomNum( spellDamage ));
	}
	else //keep current spellDamage
	{
		spellDamage = std::round( spellDamage );
	}

	return spellDamage;
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	CMagic::MagicDamage()
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Calculate and inflict magic damage.
//o------------------------------------------------------------------------------------------------o
void CMagic::MagicDamage( CChar *p, SI16 amount, CChar *attacker, WeatherType element )
{
	if( !ValidateObject( p ))
		return;

	if( p->IsDead() || p->GetHP() <= 0 )	// extra condition check, to see if deathstuff hasn't been hit yet
		return;

	CSocket *mSock = p->GetSocket();

	if( p->IsFrozen() && p->GetDexterity() > 0 && !p->IsCasting() )
	{
		p->SetFrozen( false );
		p->Dirty( UT_UPDATE );
		if( mSock != nullptr )
		{
			mSock->SysMessage( 700 ); // You are no longer frozen.
		}
	}

	// Allow damage if target is not invulnerable or in a zone safe from aggressive magic
	if( !p->IsInvulnerable() && !p->GetRegion()->IsSafeZone() && p->GetRegion()->CanCastAggressive() )
	{
		UI08 hitLoc = Combat->CalculateHitLoc();
		SI16 damage;
		if( AosMagicRules() && AosResistance::Enabled( cwmWorldState->ServerData()->ExpansionArmorCalculation(), element ))
		{
			const auto resist = Combat->CalcDef( p, hitLoc, false, element, false, true );
			if( amount <= 0 || resist >= 100 ) return;
			damage = static_cast<SI16>( std::max( 1, amount * ( 100 - resist ) / 100 ));
		}
		else
		{
			damage = Combat->ApplyDamageBonuses( element, attacker, p, MAGERY, hitLoc, amount );
			damage = Combat->ApplyDefenseModifiers( element, attacker, p, MAGERY, hitLoc, damage, true );
			if( damage <= 0 ) damage = 1;
		}

		[[maybe_unused]] bool retVal = p->Damage( damage, element, attacker, true );
		p->ReactOnDamage( element, attacker );
	}
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	CMagic::PoisonDamage()
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Apply the poison to the character.
//o------------------------------------------------------------------------------------------------o
void CMagic::PoisonDamage( CChar *p, SI32 poison, CChar *caster )
{
	if( p->IsFrozen() )
	{
		p->SetFrozen( false );
		p->Dirty( UT_UPDATE );
		CSocket *s = p->GetSocket();
		if( s != nullptr )
		{
			s->SysMessage( 700 ); // You are no longer frozen.
		}
	}

	// Allow poison damage if target is not invunlnerable or in a zone safe from aggressive magic
	if( !p->IsInvulnerable() && !p->GetRegion()->IsSafeZone() && p->GetRegion()->CanCastAggressive() )
	{
		if( poison > 5 )
		{
			poison = 5;
		}
		else if( poison < 0 )
		{
			poison = 1;
		}

		// Apply poison on target
		p->SetPoisoned( poison );
		if( ValidateObject( caster ))
		{
			p->SetPoisonedBy( caster->GetSerial() );
		}

		// Set time until poison wears off completely
		p->SetTimer( tCHAR_POISONWEAROFF, BuildTimeValue( static_cast<R64>( GetPoisonDuration( poison ))));
	}
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	CMagic::CheckFieldEffects()
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Check if character stands on a magic-field and apply effects.
//o------------------------------------------------------------------------------------------------o
auto CMagic::CheckFieldEffects( CChar& mChar ) -> void
{
	auto toCheck = MapRegion->GetMapRegion( &mChar );
	if( toCheck )
	{
		auto regItems = toCheck->GetItemList();
		for( const auto &inItemList :regItems->collection() )
		{
			if( ValidateObject( inItemList ) && inItemList->GetInstanceId() == mChar.GetInstanceId() )
			{
				if( inItemList->GetX() == mChar.GetX() && inItemList->GetY() == mChar.GetY() )
				{
					HandleFieldEffects(( &mChar ), inItemList, inItemList->GetId() );
				}
			}
		}
	}
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	CMagic::HandleFieldEffects()
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Handle the effects of characters entering field spells
//o------------------------------------------------------------------------------------------------o
bool CMagic::HandleFieldEffects( CChar *mChar, CItem *fieldItem, UI16 id )
{
	// Fast ID filter so movement doesn't invoke JS for non-field items.
	const bool isMagicField = ( id >= 0x398C && id <= 0x399F ) // fire field
		|| ( id >= 0x3914 && id <= 0x3929 ) // poison field
		|| ( id >= 0x3967 && id <= 0x398A ) // paralysis field
		|| ( id >= 0x3946 && id <= 0x3964 ); // energy field
	if( !isMagicField )
		return false;

	if( cScript *fieldScript = JSMapping->GetScript( 6005 ); fieldScript != nullptr )
	{
		const SI08 jsResult = fieldScript->OnFieldEffect( mChar, fieldItem, id );
		if( jsResult != -1 )
		{
			return jsResult == 1;
		}
	}

	CChar *caster;
	if( id >= 0x398C && id <= 0x399F ) //fire field
	{
		caster = CalcCharObjFromSer( fieldItem->GetTempVar( CITV_MOREY ));	// store caster in morey
		if( ValidateObject( caster) )
		{
			if( mChar->GetTimer( tCHAR_FIREFIELDTICK ) < cwmWorldState->GetUICurrentTime() )
			{
				// Set a timer, so another field spell cannot "tick" for this character for a short while
				mChar->SetTimer( tCHAR_FIREFIELDTICK, BuildTimeValue( static_cast<R64>( Magic->spells[28].DamageDelay() )));

				if( AosMagicRules() && mChar == caster ) return true;
				// The normal JavaScript handler uses the same AoS fire field damage.
				auto spellDamage = AosMagicRules() ? 2 : Magic->spells[28].BaseDmg();

				// Apply magic damage
				if( AosMagicRules() || !CheckResist( nullptr, mChar, 4 ))
				{
					MagicDamage( mChar, spellDamage, caster, HEAT );
				}
				else
				{
					MagicDamage( mChar, spellDamage / 2, caster, HEAT );
				}
				Effects->PlaySound( mChar, 520 );
			}
		}
		return true;
	}
	else if( id >= 0x3914 && id <= 0x3929 ) //poison field
	{
		caster = CalcCharObjFromSer( fieldItem->GetTempVar( CITV_MOREY ));	// caster is stored in MOREY
		if( ValidateObject( caster ) && mChar->IsInnocent() )
		{
			if( WillResultInCriminal( caster, mChar ) && ValidateObject( caster ) && !caster->IsGM() && !caster->IsCounselor() )
			{
				MakeCriminal( caster );
			}
		}
		if( mChar->GetTimer( tCHAR_POISONFIELDTICK ) < cwmWorldState->GetUICurrentTime() )
		{
			// Set a timer, so another field spell cannot "tick" for this character for a short while
			mChar->SetTimer( tCHAR_POISONFIELDTICK, BuildTimeValue( static_cast<R64>( Magic->spells[39].DamageDelay() )));

			// Calculate strength of poison, but disregard range check
			UI08 poisonStrength = 1;

			// Fetch average skill value of poison field caster's Magery and Poisoning skills
			UI16 skillVal = fieldItem->GetTempVar( CITV_MOREX );

			// Calculate strength of poison
			poisonStrength = CalculateMagicPoisonStrength( caster, mChar, skillVal, false, 5 );

			// Apply poison on character
			PoisonDamage( mChar, poisonStrength, caster );
			Effects->PlaySound( mChar, 520 );
		}
		return true;
	}
	else if( id >= 0x3967 && id <= 0x398A ) //paralysis field
	{
		caster = CalcCharObjFromSer( fieldItem->GetTempVar( CITV_MOREY ));	// store caster in morey
		if( mChar->IsInnocent() )
		{
			if( WillResultInCriminal( caster, mChar ) && ValidateObject( caster ) && !caster->IsGM() && !caster->IsCounselor() )
			{
				MakeCriminal( caster );
			}
		}
		if( mChar->GetTimer( tCHAR_PARAFIELDTICK ) < cwmWorldState->GetUICurrentTime() )
		{
			// Set a timer, so another field spell cannot "tick" for this character for a short while
			mChar->SetTimer( tCHAR_PARAFIELDTICK, BuildTimeValue( static_cast<R64>( Magic->spells[39].DamageDelay() )));

			if( !CheckResist( nullptr, mChar, 6 ))
			{
				Effects->TempEffect( caster, mChar, 1, 0, 0, 0 );
				Effects->PlaySound( mChar, 520 );
			}
		}
		return true;
	}
	else if( id >= 0x3946 && id <= 0x3964 ) //energy field
	{
		if( AosMagicRules() ) return true;
		caster = CalcCharObjFromSer( fieldItem->GetTempVar( CITV_MOREY ));	// store caster in morey
		if( ValidateObject( caster) )
		{
			if( RandomNum( 0, 2 ) == 1 )
			{
				if( AosMagicRules() || !CheckResist( nullptr, mChar, 4 ))
				{
					MagicDamage( mChar, fieldItem->GetTempVar( CITV_MOREX ) / 50, caster, LIGHTNING );
				}
				else
				{
					MagicDamage( mChar, fieldItem->GetTempVar( CITV_MOREX ) / 100, caster, LIGHTNING );
				}
				Effects->PlaySound( mChar, 520 );
			}
		}
		return true;
	}
	return false;
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	CMagic::BoxSpell()
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Calculate the spell box effect, depending on character's magery skill
//o------------------------------------------------------------------------------------------------o
void CMagic::BoxSpell( CSocket *s, CChar *caster, SI16& x1, SI16& x2, SI16& y1, SI16& y2, SI08& z1, SI08& z2 )
{
	SI16 x, y;
	SI08 z;
	SI16 length;

	if( s != nullptr )
	{
		x = s->GetWord( 11 );
		y = s->GetWord( 13 );
		z = s->GetByte( 16 );
	}
	else
	{
		x = caster->GetTarg()->GetX();
		y = caster->GetTarg()->GetY();
		z = caster->GetTarg()->GetZ();
	}

	length = std::max( caster->GetSkill( MAGERY ) / 130, 1 );

	x1 = x - length;
	x2 = x + length;
	y1 = y - length;
	y2 = y + length;
	z1 = z;
	z2 = z + 3;
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	CMagic::MagicTrap()
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Do the visual effect and apply damage when a player opens a trapped container
//o------------------------------------------------------------------------------------------------o
auto CMagic::MagicTrap( CChar *s, CItem *i ) -> void
{
	if( ValidateObject( s ) && ValidateObject( i ))
	{
		if( FindItemOwner( i ) == s || ObjInRange( s, i, DIST_NEARBY ))
		{
			Effects->PlayStaticAnimation( i, 0x36B0, 0x09, 0x09 );
			Effects->PlayStaticAnimation( s, 0x36B0, 0x09, 0x09 );
			Effects->PlaySound( s, 0x0207 );
			if( !AosMagicRules() && CheckResist( nullptr, s, 4 ))
			{
				MagicDamage( s, i->GetTempVar( CITV_MOREZ, 2 ) / 2, nullptr, HEAT );
			}
			else
			{
				MagicDamage( s, i->GetTempVar( CITV_MOREZ, 2 ), nullptr, HEAT );
			}
		}
		else
		{
			// Player is out of range, possibly opened the trapped container using Telekinesis from a safe distance
			Effects->PlayStaticAnimation( i, 0x36B0, 0x09, 0x09 );
			Effects->PlaySound( i, 0x0207 );
			
			// Find nearby players and apply damage to them?
			for( auto &MapArea : MapRegion->PopulateList( s ))
			{
				if( MapArea == nullptr )
					continue;

				auto regChars = MapArea->GetCharList();
				for( const auto &tempChar :regChars->collection() )
				{
					if( !ValidateObject( tempChar ) || tempChar->GetInstanceId() != s->GetInstanceId() || tempChar->GetSerial() == s->GetSerial() )
						continue;

					if( ObjInRange( tempChar, i, DIST_NEARBY ))
					{
						if( !AosMagicRules() && CheckResist( nullptr, tempChar, 4 ))
						{
							MagicDamage( tempChar, i->GetTempVar( CITV_MOREZ, 2 ) / 2, s, HEAT );
						}
						else
						{
							MagicDamage( tempChar, i->GetTempVar( CITV_MOREZ, 2 ), s, HEAT );
						}
								
						// Reveal hidden players impacted by the explosion
						if( tempChar->GetVisible() == VT_TEMPHIDDEN || tempChar->GetVisible() == VT_INVISIBLE )
						{
							tempChar->ExposeToView();
						}
					}
				}
			}
		}
		
		// Set first part of MOREZ to 0 to disable trap, but leave other parts intact
		i->SetTempVar( CITV_MOREZ, 1, 0 );
	}
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	CMagic::CheckReagents()
//|	Changes		-	to use reag-st
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Check for required reagents in player's backpack.
//o------------------------------------------------------------------------------------------------o
bool CMagic::CheckReagents( CChar *s, const CSpellInfo& spell )
{
	if( s->NoNeedReags() )
		return true;

	for( const auto& reagent : spell.Reagents() )
	{
		UI32 reagentCount = GetItemAmount( s, INVALIDID, reagent.colour, 0, reagent.colourCheck, false, reagent.sectionId );
		if( reagentCount < reagent.amount )
		{
			CSocket *socket = s->GetSocket();
			if( socket != nullptr )
			{
				socket->SysMessage( 702 ); // You do not have enough reagents to cast that spell.
			}
			return false;
		}
	}
	return true;
}

//o------------------------------------------------------------------------------------------------o
//|    Function    -    CMagic::SpellFail()
//o------------------------------------------------------------------------------------------------o
//|    Purpose        -    Do visual and sound effects when a player fails to cast a spell.
//o------------------------------------------------------------------------------------------------o
void CMagic::SpellFail( CSocket *s )
{
	CChar *mChar = s->CurrcharObj();
	Effects->PlayStaticAnimation( mChar, 0x3735, 0, 30 );
	Effects->PlaySound( mChar, 0x005C );
	mChar->TextMessage( s, 771, EMOTE, false ); // The spell fizzles.
}

/////////////////////////////////////////////////////////////////
/////////////////////////////////////////////////////////////////
/////// PCs CASTING SPELLS RELATED FUNCTIONS ////////////////////
/////////////////////////////////////////////////////////////////
/////////////////////////////////////////////////////////////////


//o------------------------------------------------------------------------------------------------o
//|	Function	-	CMagic::SelectSpell()
//|	Date		-	28 August 1999 / 10 September 1999
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Execute the selected spell to cast.
//|
//|	Changes		-	Use spells (memory version of script info )
//|					Made memory optionable
//|					Perma cached
//|					Added JS handling
//o------------------------------------------------------------------------------------------------o
bool CMagic::SelectSpell( CSocket *mSock, SI32 num )
{
	if( mSock != nullptr && HC_GetSession( mSock ) != nullptr )
	{
		mSock->SysMessage( "You cannot cast spells while customizing a house." );
		return false;
	}

	if( num < 1 || static_cast<size_t>( num ) >= spells.size() )
	{
		Console.Error( "Invalid spell ID passed to CMagic::SelectSpell() - aborting spellcast attempt!" );
		return false;
	}

	/*SI16 lowSkill = 0, highSkill = 0;*/
	CChar *mChar = mSock->CurrcharObj();

	cScript *jsScript = JSMapping->GetScript( spells[num].JSScript() );

	if( jsScript != nullptr )
	{
		// It is the responsibility of the JS script to call the proper events (ie onSpellSuccess and so forth)
		// They deal with their own mana subtraction and all sorts of things
		// They also deal with valid regions and what not.  s is *not* guaranteed to be valid (ie it could be an NPC)
		// Suggested script workflow:
		//	* Check if already casting, if so, stop and dump out
		//	* Check if frozen, if so, can't cast spell
		//	* Check if enabled
		//	* Check if scroll, wand or normal cast (scroll reduce requirements, wand do straight away)
		//	* Check requirements (min int, dex, str)
		//	* Check for reagants
		//	* Check if can cast in this area
		//	* Determine if the cast "succeeded"
		//	* If so, fire onSpellSuccess, otherwise fire onSpellFailure.  If failed, speak and return
		//	* Set the player as "casting" and freeze
		//	* Create timer for when the spell will be complete
		//	* Wait for timer to elapse
		//	* Upon timer elapsing,
		//	*	Unfreeze player
		//	*	Send target identifier if any (based on timer) and wait for callback
		//	*	If not target, do action (if any)
		//	*	If target, create onCallback function
		//	*	On callback, do stuff
		//	* NOTE * For area affect spells, use an AreaCharacterFunction
		if( jsScript->MagicSpellCast( mSock, mChar, false, num ))
		{
			return true;
		}
	}
	// Extended client spell IDs have no legacy native dispatch table entry.
	if( num > 64 )
	{
		mSock->SysMessage( 707 );
		return false;
	}

	if( !mChar->GetCanAttack() )
	{
		mSock->SysMessage( 1778 ); // You are currently under the effect of peace and can not attack!
		return false;
	}

	if( mSock->GetCursorItem() != nullptr )
	{
		// Player is holding an item, disallow casting while holding items on the cursor
		mSock->SysMessage( Dictionary->GetEntry( 2862, mSock->Language() )); // Your hands must be free to cast spells or meditate.
		return false;
	}

	SI32 type = mSock->CurrentSpellType();
	CSpellInfo curSpellCasting = spells[num];

	// Spell recovery time active? This timer stars as soon as targeting cursor is ready, and defaults to 1.0 seconds unless set otherwise in spells.dfn
	if( mChar->GetTimer( tCHAR_SPELLRECOVERYTIME ) != 0 )
	{
		if( mChar->GetTimer( tCHAR_SPELLRECOVERYTIME ) > cwmWorldState->GetUICurrentTime() )
		{
			mSock->SysMessage( 1638 ); // You must wait a little while before casting
			return false;
		}
	}

	// Player already casting a spell?
	if( mChar->GetTimer( tCHAR_SPELLTIME ) != 0 )
	{
		if( mChar->IsCasting() )
		{
			mSock->SysMessage( 762 ); // You are already casting a spell.
			return false;
		}
		else if( mChar->GetTimer( tCHAR_SPELLTIME ) > cwmWorldState->GetUICurrentTime() )
		{
			mSock->SysMessage( 1638 ); // You must wait a little while before casting
			return false;
		}
	}

	mChar->SetSpellCast( static_cast<SI32>( num ));
	if( num > 63 && num <= static_cast<SI32>( spellCount ) && spellCount <= 70 )
	{
		LogSpell( Dictionary->GetEntry( magic_table[num].spell_name ), mChar, nullptr, "(Attempted)");
	}
	if( mChar->IsJailed() && !mChar->IsGM() )
	{
		mSock->SysMessage( 704 ); // You are in jail and cannot cast spells!
		mChar->StopSpell();
		return false;
	}

	// Region checks
	CTownRegion *ourReg = mChar->GetRegion();
	if(( num == 45 && !ourReg->CanMark() ) || ( num == 52 && !ourReg->CanGate() ) ||
	   ( num == 32 && !ourReg->CanRecall() ) || ( num == 22 && !ourReg->CanTeleport() ))
	{
		mSock->SysMessage( 705 ); // This is not allowed here.
		mChar->StopSpell();
		return false;
	}

	// Check if caster can cast aggressive spells in the region they're in
	if( spells[mChar->GetSpellCast()].AggressiveSpell() )
	{
		bool allowCasting = true;
		if( mChar->GetRegion()->IsSafeZone() )
		{
			mSock->SysMessage( 1799 ); // Hostile actions are not permitted in this safe area.
			allowCasting = false;
		}
		else if( !mChar->GetRegion()->CanCastAggressive() )
		{
			mSock->SysMessage( 706 ); // This is not allowed in town.
			allowCasting = false;
		}

		if( !allowCasting )
		{
			// Not allowed to cast selected spell in this region, abort
			mChar->StopSpell();
			return false;
		}
	}

	if( !curSpellCasting.Enabled() )
	{
		mSock->SysMessage( 707 ); // That spell is currently not enabled.
		mChar->StopSpell();
		return false;
	}

	// The following loop checks to see if any item is currently equipped (if not a GM)
	if( !mChar->IsGM() && type != 2 )
	{
       bool autoUnequipEnabled = cwmWorldState->ServerData()->AutoUnequippedCasting();

		CItem *itemRHand = mChar->GetItemAtLayer( IL_RIGHTHAND );
		CItem *itemLHand = mChar->GetItemAtLayer( IL_LEFTHAND );
		auto mCharPack = mChar->GetPackItem();

		// Function to check and possibly unequip an item if it blocks spell casting
		auto handleItem = [&]( CItem* item, auto itemCheck, bool& blockFlag )
		{
			if( item && itemCheck( item ))
			{
				// If auto-unequip is enabled, make sure pack can hold another item before unequipping
				if( autoUnequipEnabled && ValidateObject( mCharPack ) && mCharPack->GetContainsList()->Num() < mCharPack->GetMaxItems() )
				{
					item->SetCont( mCharPack );
					blockFlag = false;
				}
				else
				{
					blockFlag = true;
				}
			}
			else
			{
				blockFlag = false;
			}
		};

		bool lHandBlocks = true;
		bool rHandBlocks = true;

		// Evaluate blocking for left and right hand items
		handleItem( itemLHand, []( CItem* item ) { return !AosResistance::AllowsSpellChanneling( *item ); }, lHandBlocks );
		handleItem( itemRHand, []( CItem* item ) { return !item->IsSpellBook() && !AosResistance::AllowsSpellChanneling( *item ); }, rHandBlocks );

		if( lHandBlocks || rHandBlocks )
		{
			mSock->SysMessage( 708 ); // You cannot cast with a weapon equipped.
			mChar->StopSpell();
			return false;
		}
	}

	if( mChar->GetVisible() == VT_TEMPHIDDEN || mChar->GetVisible() == VT_INVISIBLE )
	{
		mChar->ExposeToView();
	}
	mChar->BreakConcentration( mSock );

	//			What the JavaScript event has to handle:

	//			- Reag consumption
	//			- Health consumption
	//			- Mana consumption
	//			- Stamina consumption

	//			- Delay measurement

	SI16 castDelay = -2;

	// If more than one script contains the onSpellCast/onScrollCast events, whichever script runs last will
	// determine the final delay value
	std::vector<UI16> scriptTriggers = mChar->GetScriptTriggers();
	for( auto scriptTrig : scriptTriggers )
	{
		cScript *toExecute = JSMapping->GetScript( scriptTrig );
		if( toExecute != nullptr )
		{
			// Events:
			//  type 0: onSpellCast   (SpellBook)
			//  type 1: onScrollCast  (Scroll)
			//  type 2: onScrolllCast (Wand)

			if( type == 0 )
			{
				castDelay = toExecute->OnSpellCast( mChar, num );
			}
			else
			{
				castDelay = toExecute->OnScrollCast( mChar, num );
			}
		}
	}

	// If Delay is -1 the spell should be canceled
	if( castDelay == -1 )
	{
		mChar->StopSpell();
		return false;
	}

	if(( castDelay == -2 ) && !mChar->IsGM() )
	{
		// type == 2 - Wands
		if( type != 2 )
		{
			if( !CheckMana( mChar, num ))
			{
				mSock->SysMessage( 696 ); // You have insufficient mana to cast that spell.
				mChar->StopSpell();
				return false;
			}
			if( !CheckStamina( mChar, num ))
			{
				mSock->SysMessage( 697 ); // You have insufficient stamina to cast that spell.
				mChar->StopSpell();
				return false;
			}
			if( !CheckHealth( mChar, num ))
			{
				mSock->SysMessage( 698 ); // You have insufficient health to cast that spell.
				mChar->StopSpell();
				return false;
			}
		}
	}

	mChar->SetNextAct( 75 );		// why 75?

	// Delay measurement...
	if( castDelay >= 0 )
	{
		mChar->SetTimer( tCHAR_SPELLTIME, BuildTimeValue( static_cast<R64>( castDelay ) / 1000.0 ));
		if( !cwmWorldState->ServerData()->CastSpellsWhileMoving() )
		{
			mChar->SetFrozen( true );
			mChar->Dirty( UT_UPDATE );
		}
	}
	else if( type == 0 && mChar->GetCommandLevel() < CL_GM ) // if they are a gm they don't have a delay :-)
	{
		mChar->SetTimer( tCHAR_SPELLTIME, BuildTimeValue( AosResistance::CastingDelay( *mChar, curSpellCasting.Delay() )));
		if( !cwmWorldState->ServerData()->CastSpellsWhileMoving() )
		{
			mChar->SetFrozen( true );
			mChar->Dirty( UT_UPDATE );
		}
	}
	else
	{
		// Inform GM why there's no spellcast delay
		mSock->SysMessage( 6280 ); // Spellcast delay ignored due to elevated command level!
		mChar->SetTimer( tCHAR_SPELLTIME, 0 );
	}
	// Delay measurement end

	//if( !mChar->IsOnHorse() )
		Effects->PlaySpellCastingAnimation( mChar, curSpellCasting.Action(), false, false ); // do the action

	std::string temp;
	if( spells[num].FieldSpell() )
	{
		if( mChar->GetSkill( MAGERY ) > 600 )
		{
			temp = "Vas " + curSpellCasting.Mantra();
		}
		else
		{
			temp = curSpellCasting.Mantra();
		}
	}
	else
	{
		temp = curSpellCasting.Mantra();
	}

	mChar->TextMessage( nullptr, temp, TALK, false );
	mChar->SetCasting( true );
	return true;

}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	CMagic::GetFieldDir()
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Gets field direction
//o------------------------------------------------------------------------------------------------o
UI08 CMagic::GetFieldDir( CChar *s, SI16 x, SI16 y )
{
	UI08 fieldDir = 0;
	switch( Movement->Direction( s, x, y ))
	{
		case NORTH:
		case SOUTH:
			break;
		case EAST:
		case WEST:
			fieldDir = 1;
			break;
		case NORTHEAST:
		case SOUTHEAST:
		case SOUTHWEST:
		case NORTHWEST:
		case UNKNOWNDIR:
			switch( s->GetDir() )
			{
				case NORTH:
				case SOUTH:
					break;
				case NORTHEAST:
				case EAST:
				case SOUTHEAST:
				case SOUTHWEST:
				case WEST:
				case NORTHWEST:
					fieldDir = 1;
					break;
				default:
					Console.Error( " Fallout of switch statement without default. uox3.cpp, GetFieldDir()" );
					break;
			}
			break;
		default:
			Console.Error( " Fallout of switch statement without default. uox3.cpp, GetFieldDir()" );
			break;
	}
	return fieldDir;
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	CMagic::ConsumeSpellResources()
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Handles mana/health/stamina and reagent consumption for spellcasting
//o------------------------------------------------------------------------------------------------o
void CMagic::ConsumeSpellResources( CSocket *s, CChar *caster, SI08 curSpell, bool skipReagents )
{
	// Consume mana/health/stamina for the spellcast attempt, if 
	// caster is an NPC or spelltype is spellbook or scrolls
	bool validSocket = ( s != nullptr );
	if( caster->IsNpc() || ( validSocket && ( s->CurrentSpellType() != 2 )))
	{
		SubtractMana( caster, AosResistance::SpellManaCost( *caster, spells[curSpell].Mana() ));
		if( spells[curSpell].Health() > 0 )
		{
			SubtractHealth( caster, spells[curSpell].Health(), curSpell );
		}
		SubtractStamina( caster, spells[curSpell].Stamina() );
	}

	// Consume reagents for the spellcast attempt
	if( validSocket && s->CurrentSpellType() == 0 && !caster->IsNpc() && !skipReagents )
	{
		DelReagents( caster, spells[curSpell] );
	}
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	CMagic::CheckMagicSkill()
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Handles skill checks for spellcasting
//o------------------------------------------------------------------------------------------------o
bool CMagic::CheckMagicSkill( CSocket *s, CChar *caster, SI08 curSpell )
{
	bool validSocket = ( s != nullptr );
	SI16 lowSkill = 0, highSkill = 0;
	if( validSocket && s->CurrentSpellType() == 1 && cwmWorldState->ServerData()->CutScrollRequirementStatus() ) // only if enabled
	{
		lowSkill	= spells[curSpell].ScrollLow();
		highSkill	= spells[curSpell].ScrollHigh();
	}
	else
	{
		lowSkill	= spells[curSpell].LowSkill();
		highSkill	= spells[curSpell].HighSkill();
	}

	// Do the skill check, and fizzle if player fails
	if( !caster->IsNpc() && !caster->IsGM() && ( !Skills->CheckSkill( caster, MAGERY, lowSkill, highSkill )))
	{
		if( validSocket )
		{
			SpellFail( s );
		}
		caster->StopSpell();
		return false;
	}
	else if( caster->IsNpc() )
	{
		// Run a skillcheck for NPC to give them a chance to gain skill - if that option is enabled in ini
		Skills->CheckSkill( caster, MAGERY, lowSkill, highSkill );
	}
	return true;
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	CMagic::CastSpell()
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Handles a character's attempt to cast spells
//o------------------------------------------------------------------------------------------------o
void CMagic::CastSpell( CSocket *s, CChar *caster )
{
	// for LocationTarget spell like ArchCure, ArchProtection etc...
	const SI32 curSpell = caster->GetSpellCast();
	
	// No spell! Abort
	if( curSpell < 1 || static_cast<size_t>( curSpell ) >= spells.size() )
		return;

	cScript *jsScript = JSMapping->GetScript( spells[curSpell].JSScript() );
	if( jsScript != nullptr )
	{
		if( jsScript->MagicSpellCast( s, caster, true, curSpell ))
		{
			return;
		}
	}
	if( curSpell > 64 )
	{
		caster->StopSpell();
		return;
	}

	if( caster->IsCasting() )
		return;	// interrupted

	caster->StopSpell();

	std::vector<UI16> scriptTriggers = caster->GetScriptTriggers();
	for( auto scriptTrig : scriptTriggers )
	{
		cScript *toExecute = JSMapping->GetScript( scriptTrig );
		if( toExecute != nullptr )
		{
			// If script returns true/1, prevent other scripts with event from running
			if( toExecute->OnSpellSuccess( caster, curSpell ) == 1 )
			{
				break;
			}
		}
	}

	CChar *src = caster;
	bool validSocket = ( s != nullptr );

	// Check if caster can cast aggressive spells in the region they're in
	if( spells[curSpell].AggressiveSpell() )
	{
		bool allowCasting = true;
		if( caster->GetRegion()->IsSafeZone() )
		{
			// Caster is in a safe zone, where all aggressive actions are forbidden
			if( validSocket )
			{
				s->SysMessage( 1799 ); // Hostile actions are not permitted in this safe area.
			}
			allowCasting = false;
		}
		else if( !caster->GetRegion()->CanCastAggressive() )
		{
			// Caster is in a region where casting aggressive spells is forbidden
			if( validSocket )
			{
				s->SysMessage( 709 ); // You can't cast in town!
			}
			allowCasting = false;
		}
		if( !allowCasting )
			return;
	}

	if( curSpell == 32 || curSpell == 52 )
	{
		if( !cwmWorldState->ServerData()->TravelSpellsWhileAggressor() )
		{
			// Aggressor flag only matters against other players, not against NPCs
			if(( caster->IsAggressor( true ) && ValidateObject( caster->GetTarg() ) && caster->GetTarg()->IsInnocent() ))
			{
				if( validSocket )
				{
					s->SysMessage( 2066 ); // You are not allowed to use Recall or Gate spells while being the aggressor in a fight!
				}
				return;
			}
		}

		if( caster->IsCriminal() || caster->HasStolen() )
		{
			if( validSocket )
			{
				s->SysMessage( 9278 ); // You cannot use Recall or Gate spells while you have an active criminal flag, or if you have stolen recently!
			}
			return;
		}
	}

	// Check mana at release and roll once for Lower Reagent Cost in the native fallback.
	if( AosMagicRules() && ( !validSocket || s->CurrentSpellType() != 2 ) && !CheckMana( caster, curSpell ))
	{
		caster->StopSpell();
		return;
	}
	bool skipReagents = false;
	if( validSocket && s->CurrentSpellType() == 0 && !caster->IsNpc() )
	{
		const int lrc = AosResistance::EquipmentAttribute( *caster, &CBaseObject::GetAosLowerReagentCost, 100 );
		skipReagents = lrc >= 100 || ( lrc > 0 && RandomNum( 1, 100 ) <= lrc );
	}

	//Check for enough reagents
	// type == 0 -> SpellBook
	if( validSocket && s->CurrentSpellType() == 0 && !skipReagents && !CheckReagents( caster, spells[curSpell] ))
	{
		caster->StopSpell();
		return;
	}

	// Let human NPC casters say the magic words as they cast spells
	if( caster->IsNpc() && cwmWorldState->creatures[caster->GetId()].IsHuman() )
	{
		std::string temp;
		if( spells[curSpell].FieldSpell() )
		{
			if( caster->GetSkill( MAGERY ) > 600 )
			{
				temp = "Vas " + spells[curSpell].Mantra();
			}
			else
			{
				temp = spells[curSpell].Mantra();
			}
		}
		else
		{
			temp = spells[curSpell].Mantra();
		}

		caster->TextMessage( nullptr, temp, TALK, false );
	}

	if( curSpell > 63 && static_cast<UI32>(curSpell) <= spellCount && spellCount <= 70 )
	{
		LogSpell( Dictionary->GetEntry( magic_table[curSpell].spell_name ), caster, nullptr, "(Succeeded)");
	}

	if( spells[curSpell].RequireTarget() )					// target spells if true
	{
		CItem *i = nullptr;
		if( validSocket && spells[curSpell].TravelSpell() )				// travel spells.... mark, recall and gate
		{
			// Region checks
			CTownRegion *ourReg = caster->GetRegion();
			if(( curSpell == 45 && !ourReg->CanMark() ) || ( curSpell == 52 && !ourReg->CanGate() ) ||
			   ( curSpell == 32 && !ourReg->CanRecall() ) || ( curSpell == 22 && !ourReg->CanTeleport() ))
			{
				if( validSocket )
				{
					s->SysMessage( 705 ); // This is not allowed here.
				}
				return;
			}
			// mark, recall and gate go here
			if( !caster->IsNpc() )
			{
				i = CalcItemObjFromSer( s->GetDWord( 7 ));
			}
			if( ValidateObject( i ))
			{
				if( i->GetCont() != nullptr || LineOfSight( s, caster, i->GetX(), i->GetY(), i->GetZ(), WALLS_CHIMNEYS + DOORS + FLOORS_FLAT_ROOFING, false ) || caster->IsGM() )
				{
					if(( i->GetType() == IT_RECALLRUNE || (( curSpell == 32 || curSpell == 52 ) && i->GetType() == IT_RUNEBOOK )) || ( curSpell != 45 && i->GetType() == IT_KEY && cwmWorldState->ServerData()->TravelSpellsFromBoatKeys() ))
					{
						switch( curSpell )
						{
							case 32: //////////// (32) RECALL ////////////////
							case 45: //////////// (45) MARK //////////////////
							case 52: //////////// (52) GATE //////////////////
							{
								// Check for onSpellTargetSelect on spell caster
								scriptTriggers.clear();
								scriptTriggers.shrink_to_fit();
								scriptTriggers = caster->GetScriptTriggers();
								for( auto scriptTrig : scriptTriggers )
								{
									cScript *toExecute = JSMapping->GetScript( scriptTrig );
									if( toExecute != nullptr )
									{
										auto retVal = toExecute->OnSpellTargetSelect( caster, i, curSpell );
										if( retVal == 1 )
										{
											break;
										}
										else if( retVal == 2 )
										{
											return;
										}
									}
								}

								// Check for onSpellTarget on spell target
								scriptTriggers.clear();
								scriptTriggers.shrink_to_fit();
								scriptTriggers = i->GetScriptTriggers();
								for( auto scriptTrig : scriptTriggers )
								{
									cScript *toExecute = JSMapping->GetScript( scriptTrig );
									if( toExecute != nullptr )
									{
										// If script returns true/1, prevent other scripts with event from running
										// If script returns 2, spell being cast on this target was rejected
										auto retVal = toExecute->OnSpellTarget( i, caster, curSpell );
										if( retVal == 1 )
										{
											break;
										}
										else if( retVal == 2 )
										{
											return;
										}
									}
								}

								// Let's do all these as the final step after everything else has been cleared
								ConsumeSpellResources( s, caster, curSpell, skipReagents );
								if( !CheckMagicSkill( s, caster, curSpell ))
								{
									return;
								}
								PlaySound( src, curSpell );
								DoMoveEffect( curSpell, i, src );
								DoStaticEffect( src, curSpell );

								(*(( MAGIC_ITEMFUNC )magic_table[curSpell-1].mag_extra ))( s, caster, i, curSpell );
								break;
							}
							default:
								Console.Error( oldstrutil::format( " Unknown Travel spell %i, magic.cpp", curSpell ));
								break;
						}
					}
					else if( validSocket )
					{
						s->SysMessage( 710 ); // That item is not a recall rune.
					}
				}
				else if( validSocket )
				{
					s->SysMessage( 683 ); // There seems to be something in the way.
				}
			}
			else if( validSocket )
			{
				s->SysMessage( 710 ); // That item is not a recall rune.
			}
			return;
		}

		if( spells[curSpell].RequireCharTarget() )
		{
			// TARGET CALC HERE
			CChar *c = nullptr;
			if( validSocket && !caster->IsNpc() )
			{
				c = CalcCharObjFromSer( s->GetDWord( 7 ));
			}
			else
			{
				c = caster->GetTarg();
			}

			if( ValidateObject( c )) // we have to have targetted a person to kill them :)
			{
				if( !ObjInRange( c, caster, cwmWorldState->ServerData()->CombatMaxSpellRange() ))
				{
					if( validSocket )
					{
						s->SysMessage( 712 ); // You can't cast on someone that far away!
					}
					return;
				}
				if( LineOfSight( s, caster, c->GetX(), c->GetY(), c->GetZ(), WALLS_CHIMNEYS + DOORS + FLOORS_FLAT_ROOFING, false ) || caster->IsGM() )
				{
					bool attackTarget = false;
					if( spells[curSpell].AggressiveSpell() )
					{
						if( c->GetRegion()->IsSafeZone() )
						{
							// Target is in a safe zone, where all aggressive actions are forbidden
							if( validSocket )
							{
								s->SysMessage( 1799 ); // Hostile actions are not permitted in this safe area.
							}
							return;
						}
						else if( !c->GetRegion()->CanCastAggressive() )
						{
							// Target is in a region where casting aggressive spells is forbidden
							if( validSocket )
							{
								s->SysMessage( 709 ); // You can't cast in town!
							}
							return;
						}
						if( c->GetNpcAiType() == AI_PLAYERVENDOR || c->IsInvulnerable() )
						{
							if( validSocket )
							{
								s->SysMessage( 713 ); // They are invulnerable merchants!
							}
							return;
						}
						attackTarget = true;
					}

					UI08 spellType = 0;
					switch( curSpell )
					{
						case 1:  // Clumsy
						case 3:  // Feeblemind
						case 4:  // Heal 2-26-00 used OSI values from UO book
						case 5:  // Magic Arrow
						case 6:  // Night Sight
						case 7:	 // Reactive Armor
						case 8:  // Weaken
						case 9:  // Agility
						case 10: // Cunning
						case 11: // Cure
						case 12: // Harm
						case 15: // Protection
						case 16: // Strength
						case 17: // Bless
						case 18: // Fireball
						case 20: // Poison
						case 27: // Curse
						case 29: // Greater Heal
						case 30: // Lightning
						case 31: // Mana drain
						case 37: // Mind Blast
						case 38: // Paralyze
						case 41: // Dispel
						case 42: // Energy Bolt
						case 43: // Explosion
						case 44: // Invisibility
						case 51: // Flamestrike
						case 53: // Mana Vampire
						case 59: // Resurrection
						{
							// Check for onSpellTargetSelect on spell caster
							scriptTriggers.clear();
							scriptTriggers.shrink_to_fit();
							scriptTriggers = caster->GetScriptTriggers();
							for( auto scriptTrig : scriptTriggers )
							{
								cScript *toExecute = JSMapping->GetScript( scriptTrig );
								if( toExecute != nullptr )
								{
									auto retVal = toExecute->OnSpellTargetSelect( caster, c, curSpell );
									if( retVal == 1 )
									{
										break;
									}
									else if( retVal == 2 )
									{
										return;
									}
								}
							}

							// Check for onSpellTarget event on spell target
							scriptTriggers.clear();
							scriptTriggers.shrink_to_fit();
							scriptTriggers = c->GetScriptTriggers();
							for( auto scriptTrig : scriptTriggers )
							{
								cScript *toExecute = JSMapping->GetScript( scriptTrig );
								if( toExecute != nullptr )
								{
									auto retVal = toExecute->OnSpellTarget( c, caster, curSpell );
									if( retVal == 1 )
									{
										break;
									}
									else if( retVal == 2 )
									{
										return;
									}
								}
							}

							// All ok, continue casting spell
							spellType = 1;
							break;
						}
						case 46:	// Mass cure
						case 25:	// Arch Cure
						case 26:	// Arch Protection
						case 49:	// Chain Lightning
						case 54:	// Mass Dispel
						case 55:	// Meteor Swarm
						{
							// Check for onSpellTargetSelect on spell caster
							scriptTriggers.clear();
							scriptTriggers.shrink_to_fit();
							scriptTriggers = caster->GetScriptTriggers();
							for( auto scriptTrig : scriptTriggers )
							{
								cScript *toExecute = JSMapping->GetScript( scriptTrig );
								if( toExecute != nullptr )
								{
									auto retVal = toExecute->OnSpellTargetSelect( caster, c, curSpell );
									if( retVal == 1 )
									{
										break;
									}
									else if( retVal == 2 )
									{
										return;
									}
								}
							}

							// Check for onSpellTarget on spell target
							scriptTriggers.clear();
							scriptTriggers.shrink_to_fit();
							scriptTriggers = c->GetScriptTriggers();
							for( auto scriptTrig : scriptTriggers )
							{
								cScript *toExecute = JSMapping->GetScript( scriptTrig );
								if( toExecute != nullptr )
								{
									auto retVal = toExecute->OnSpellTarget( c, caster, curSpell );
									if( retVal == 1 )
									{
										break;
									}
									else if( retVal == 2 )
									{
										return;
									}
								}
							}
							spellType = 2;
							break;
						}
						default:
							Console.Error( oldstrutil::format( " Unknown CharacterTarget spell %i, magic.cpp", curSpell ));
							break;
					}

					if( spellType != 0 )
					{
						// Let's do all these as the final step after everything else has been cleared
						ConsumeSpellResources( s, caster, curSpell, skipReagents );
						if( !CheckMagicSkill( s, caster, curSpell ))
						{
							return;
						}
						if( attackTarget )
						{
							Combat->AttackTarget( caster, c );
						}

						if( spells[curSpell].SpellReflectable() )
						{
							if( CheckMagicReflect( c ))
							{
								src = c;
								c = caster;
							}
						}

						// Don't play sound and effects for these direct damagespells - it's handled
						// in effect.cpp after their damage delay timer has expired. Dispel is also a special case
						if( curSpell != 5 && curSpell != 12 && curSpell != 18 && curSpell != 30 && curSpell != 41
							&& curSpell != 42 && curSpell != 43 && curSpell != 49 && curSpell != 51 && curSpell != 55 )
						{
							if( caster->IsNpc() )
							{
								PlaySound( c, curSpell );
							}
							else
							{
								PlaySound( src, curSpell );
							}

							DoMoveEffect( curSpell, c, src );
							DoStaticEffect( c, curSpell );
						}

						if( spellType == 1 )
						{
							(*(( MAGIC_CHARFUNC )magic_table[curSpell-1].mag_extra ))( caster, c, src, curSpell );
						}
						else
						{
							(*(( MAGIC_TESTFUNC )magic_table[curSpell-1].mag_extra ))( s, caster, c, src, curSpell );
						}
					}
				}
				else if( validSocket )
				{
					s->SysMessage( 683 ); // There seems to be something in the way.
				}
			}
			else if( validSocket )
			{
				s->SysMessage( 715 ); // That is not a person.
			}
		}
		else if( spells[curSpell].RequireLocTarget() )
		{
			SI16 x = 0;
			SI16 y = 0;
			SI08 z = 0;
			CBaseObject *getTarg = nullptr;
			if( !caster->IsNpc() )
			{
				if( s->GetDWord( 7 ) != INVALIDSERIAL )
				{
					SERIAL targSer = s->GetDWord( 7 );
					if( targSer >= BASEITEMSERIAL )
					{
						getTarg = CalcItemObjFromSer( targSer );
					}
					else
					{
						getTarg = CalcCharObjFromSer( targSer );
					}
				}
				else
				{
					x = s->GetWord( 11 );
					y = s->GetWord( 13 );
					z = s->GetByte( 16 ) + Map->TileHeight( s->GetWord( 17 ));
				}
			}
			else
			{
				getTarg = caster->GetTarg();
			}

			if( ValidateObject( getTarg ))
			{
				if( !getTarg->CanBeObjType( OT_ITEM ) || (static_cast<CItem *>(getTarg))->GetCont() == nullptr )
				{
					x = getTarg->GetX();
					y = getTarg->GetY();
					z = getTarg->GetZ();
				}
				else if( validSocket )
				{
					s->SysMessage( 717 ); // That is not a valid location.
					return;
				}
			}

			if( spells[curSpell].AggressiveSpell() )
			{
				CTownRegion *targetRegion = CalcRegionFromXY( x, y, caster->WorldNumber(), caster->GetInstanceId() );
				if( targetRegion->IsSafeZone() )
				{
					// Target location is in a region where hostile actions are forbidden, disallow
					if( validSocket )
					{
						s->SysMessage( 1799 ); // Hostile actions are not permitted in this safe area.
					}
					return;
				}
				else if( !targetRegion->CanCastAggressive() )
				{
					// Target location is in a region where casting aggressive spells is forbidden, disallow
					if( validSocket )
					{
						s->SysMessage( 709 ); // You can't cast in town!
					}
					return;
				}
			}

			// Check distance to target location vs CombatMaxSpellRange
			UI16 targDist;
			Point3_st targLocation = Point3_st( x, y, z );
			Point3_st difference	= caster->GetLocation() - targLocation;
			targDist			= static_cast<UI16>( difference.Mag() );
			if( targDist > cwmWorldState->ServerData()->CombatMaxSpellRange() )
			{
				if( validSocket )
				{
					s->SysMessage( 393 ); // That is too far away.
				}
				return;
			}

			if( LineOfSight( s, caster, x, y, z, WALLS_CHIMNEYS + DOORS + FLOORS_FLAT_ROOFING, false ))
			{
				if( spells[curSpell].FieldSpell() )
				{
					ConsumeSpellResources( s, caster, curSpell, skipReagents );
					if( !CheckMagicSkill( s, caster, curSpell ))
					{
						return;
					}
					UI08 j = GetFieldDir( caster, x, y );
					PlaySound( src, curSpell );
					DoStaticEffect( src, curSpell );
					(*(( MAGIC_FIELDFUNC )magic_table[curSpell-1].mag_extra ))( s, caster, j, x, y, z, curSpell );
				}
				else if( spells[curSpell].RequireNoTarget() )
				{
					switch( curSpell )
					{
						case 2: //create food
						case 22:// Teleport
						case 25:// Arch Cure
						case 26:// Arch Protection
						case 33:// Blade Spirits
						case 34:// Dispel Field
						case 40:// Summon Creature
						case 46:// Mass curse
						case 48:// Reveal
						case 49:// Chain Lightning
						case 54:// Mass Dispel
						case 55:// Meteor Swarm
						case 60:// Summon Air Elemental
						case 61:// Summon Daemon
						case 62:// Summon Earth Elemental
						case 63:// Summon Fire Elemental
						case 64:// Summon water Elemental
						case 65:// Summon Hero
						case 58:// Energy Vortex
							ConsumeSpellResources( s, caster, curSpell, skipReagents );
							if( !CheckMagicSkill( s, caster, curSpell ))
							{
								return;
							}
							if( curSpell != 48 )
							{
								PlaySound( src, curSpell );
								DoStaticEffect( src, curSpell );
							}
							(*(( MAGIC_LOCFUNC )magic_table[curSpell-1].mag_extra ))( s, caster, x, y, z, curSpell );
							break;
						default:
							Console.Error(oldstrutil::format( " Unknown LocationTarget spell %i", curSpell ));
							break;
					}
				}
			}
			else if( validSocket )
			{
				s->SysMessage( 717 ); // That is not a valid location.
			}
		}
		else if( spells[curSpell].RequireItemTarget() && validSocket )
		{
			i = CalcItemObjFromSer( s->GetDWord( 7 ));
			if( ValidateObject( i ))
			{
				auto iCont = i->GetCont();
				if( iCont != nullptr && FindItemOwner( i ) != caster )
				{
					s->SysMessage( 718 ); // You can't cast on an item that far away!
					return;
				}

				if( iCont == nullptr && !ObjInRange( caster, i, cwmWorldState->ServerData()->CombatMaxSpellRange() ))
				{
					s->SysMessage( 718 ); // You can't cast on an item that far away!
					return;
				}

				if( iCont == nullptr && !LineOfSight( s, caster, i->GetX(), i->GetY(), i->GetZ(), WALLS_CHIMNEYS + DOORS + FLOORS_FLAT_ROOFING, false ) && !caster->IsGM() )
				{
					s->SysMessage( 683 ); // There seems to be something in the way.
					return;
				}

				switch( curSpell )
				{
					case 13:	// Magic Trap
					case 14:	// Magic Untrap
					case 19:	// Magic Lock
					case 23:	// Magic Unlock
					case 21:	// Telekinesis
						ConsumeSpellResources( s, caster, curSpell, skipReagents );
						if( !CheckMagicSkill( s, caster, curSpell ))
						{
							return;
						}
						(*(( MAGIC_ITEMFUNC )magic_table[curSpell-1].mag_extra))( s, caster, i, curSpell );
						break;
					default:
						Console.Error( oldstrutil::format(" Unknown ItemTarget spell %i, magic.cpp", curSpell ));
						break;
				}
			}
			else
			{
				s->SysMessage( 711 ); // That is not a valid item.
			}
		}
		else if( validSocket )
		{
			s->SysMessage( 720 ); // Can't cope with this spell, requires a target but it doesn't specify what type.
		}
		return;
	}
	else if( spells[curSpell].RequireNoTarget() )
	{
		// non targetted spells
		ConsumeSpellResources( s, caster, curSpell, skipReagents );
		if( !CheckMagicSkill( s, caster, curSpell ))
		{
			return;
		}
		PlaySound( src, curSpell );
		DoStaticEffect( src, curSpell );
		switch( curSpell )
		{
			case 2:		// Create food
			case 40:	// Summon Monster	// summon monster is 40, not 33
			case 35:
			case 36:	// Magic Reflection
			case 56:	// Poly Morph
			case 57:	// Earthquake
			case 60:	// Summon Air Elemental
			case 61:	// Summon Daemon
			case 62:	// Summon Earth Elemental
			case 63:	// Summon Fire Elemental
			case 64:	// Summon Water Elemental
			case 65:	// Summon Hero
			case 67:
				(*(( MAGIC_NOFUNC )magic_table[curSpell-1].mag_extra ))( s, caster, curSpell );
				break;
			default:
				Console.Error( oldstrutil::format( " Unknown NonTarget spell %i, magic.cpp", curSpell ));
				break;
		}
		return;
	}

}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	CMagic::LoadScript()
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Loads spell data from spell DFNs
//|
//|	Notes		-	Avoid multiple reading of the spell script every time a spell is
//|					cast to avoid crippling the server when a mage enters combat
//o------------------------------------------------------------------------------------------------o
void CMagic::LoadScript( void )
{
	spells.clear();
	spellCount = 0;

	// Spell IDs are data-driven. Determine the largest configured ID before loading
	// the spell data so new scripted spells do not require a matching core change.
	SI32 maxSpellId = 0;
	for( auto &spellScp : FileLookup->ScriptListings[spells_def] )
	{
		if( spellScp == nullptr )
			continue;

		for( const auto &[spEntry, spellLoad] : spellScp->collection() )
		{
			if( spellLoad == nullptr )
				continue;

			auto spellSections = oldstrutil::sections( spEntry, " " );
			if( spellSections.size() > 1 && spellSections[0] == "SPELL" )
			{
				SI32 spellId = static_cast<SI32>( std::stol( oldstrutil::trim( oldstrutil::removeTrailing( spellSections[1], "//" )), nullptr, 0 ));
				if( spellId > maxSpellId )
				{
					maxSpellId = spellId;
				}
			}
		}
	}

	// Spell IDs start at one; index zero remains unused for compatibility.
	spells.resize( static_cast<size_t>( maxSpellId ) + 1 );

	std::string spEntry;
	std::string tag, data, UTag;
	SI32 i = 0;
	for( auto &spellScp : FileLookup->ScriptListings[spells_def] )
	{
		if( spellScp == nullptr )
			continue;

		for( const auto &[spEntry, SpellLoad]:spellScp->collection() )
		{
			if( SpellLoad == nullptr )
				continue;

			auto ssecs = oldstrutil::sections( spEntry, " " );
			if( ssecs[0] == "SPELL" )
			{
				i = static_cast<SI32>( std::stol( oldstrutil::trim( oldstrutil::removeTrailing( ssecs[1], "//" )), nullptr, 0 ));
				if( i > 0 && static_cast<size_t>( i ) < spells.size() )
				{
					++spellCount;
					spells[i].Enabled( false );

					//Console.Log( "Spell number: %i", "spell.log", i ); // Disabled for performance reasons
					for( const auto &sec : SpellLoad->collection() )
					{
						tag = sec->tag;
						data = sec->data;
						UTag = oldstrutil::upper( tag );
						data = oldstrutil::trim( oldstrutil::removeTrailing( data, "//" ));
						//Console.Log( "Tag: %s\tData: %s", "spell.log", UTag.c_str(), data.c_str() ); // Disabled for performance reasons
						switch(( UTag.data()[0] ))
						{
							case 'A':
								if( UTag == "ACTION" )
								{
									spells[i].Action( static_cast<UI16>( std::stoul( data, nullptr, 0 )));
								}
								break;
							case 'B':
								if( UTag == "BASEDMG" )
								{
									spells[i].BaseDmg( static_cast<SI16>( std::stoi( data, nullptr, 0 )));
								}
								break;
							case 'C':
								if( UTag == "CIRCLE" )
								{
									spells[i].Circle( static_cast<UI08>( std::stoul( data, nullptr, 0 )));
								}
								break;
							case 'D':
								if( UTag == "DAMAGEDELAY" )
								{
									spells[i].DamageDelay( static_cast<R64>( std::stod( data )));
								}
								else if( UTag == "DELAY" )
								{
									spells[i].Delay( static_cast<R64>( std::stod( data )));
								}
								break;
							case 'E':
								if( UTag == "ENABLE" ) // presence of enable is enough to enable it
								{
									spells[i].Enabled( std::stoul( data, nullptr, 0 ) != 0 );
								}
								break;
							case 'F':
								if( UTag == "FLAGS" )
								{
									auto ssecs = oldstrutil::sections( data, " " );
									if( ssecs.size() > 1 )
									{
										// This is used to load flags from old-style spells.dfn, where flags are written as FLAGS=## ## instead of FLAGS=0x####
										spells[i].Flags((( static_cast<UI08>( std::stoul( oldstrutil::trim( oldstrutil::removeTrailing( ssecs[0], "//" )), nullptr, 16 ))) << 8 ) |
												    static_cast<UI08>( std::stoul( oldstrutil::trim( oldstrutil::removeTrailing( ssecs[1], "//" )), nullptr, 16 )));
									}
									else
									{
										spells[i].Flags( static_cast<UI16>( std::stoul( data, nullptr, 0 )));
									}
								}
								break;
							case 'G':
								break;
							case 'H':
								if( UTag == "HISKILL" )
								{
									spells[i].HighSkill( static_cast<SI16>( std::stoi( data, nullptr, 0 )));
								}
								else if( UTag == "HEALTH" )
								{
									spells[i].Health( static_cast<SI16>( std::stoi( data, nullptr, 0 )));
								}
								break;
							case 'L':
								if( UTag == "LOSKILL" )
								{
									spells[i].LowSkill( static_cast<SI16>( std::stoi( data, nullptr, 0 )));
								}
								break;
							case 'M':
								if( UTag == "MANA" )
								{
									spells[i].Mana( static_cast<SI16>( std::stoi( data, nullptr, 0 )));
								}
								else if( UTag == "MANTRA" )
								{
									spells[i].Mantra( data );
								}
								else if( UTag == "MOVEFX" )
								{
									auto ssecs = oldstrutil::sections( data, " " );
									if( ssecs.size() > 1 )
									{
										CMagicMove *mv = spells[i].MoveEffectPtr();
										mv->Effect( static_cast<UI08>( std::stoul( oldstrutil::trim( oldstrutil::removeTrailing( ssecs[0], "//" )), nullptr, 16 )), static_cast<UI08>( std::stoul( oldstrutil::trim( oldstrutil::removeTrailing( ssecs[1], "//" )), nullptr, 16 )));
										mv->Speed( static_cast<UI08>( std::stoul( oldstrutil::trim( oldstrutil::removeTrailing( ssecs[2], "//" )), nullptr, 16 )));
										mv->Loop( static_cast<UI08>( std::stoul( oldstrutil::trim( oldstrutil::removeTrailing( ssecs[3], "//" )), nullptr, 16 )));
										mv->Explode( static_cast<UI08>( std::stoul( oldstrutil::trim( oldstrutil::removeTrailing( ssecs[4], "//" )), nullptr, 16 )));
									}
								}
								break;
							case 'N':
								break;
							case 'P':
								break;
							case 'R':
								if( UTag == "RECOVERYDELAY" )
								{
									spells[i].RecoveryDelay( static_cast< R64 >( std::stod( data )));
								}
								else if( UTag == "REAGENT" )
								{
									auto reagentData = oldstrutil::sections( data, "," );
									if( reagentData.size() < 2 || reagentData.size() > 3 )
									{
										Console.Warning( oldstrutil::format( "Invalid REAGENT tag in spell %i: expected section,amount[,colour]", i ));
										break;
									}

									std::string sectionId = oldstrutil::trim( reagentData[ 0 ] );
									if( sectionId.empty() )
									{
										break;
									}

									UI16 amount = static_cast< UI16 >( std::stoul( oldstrutil::trim( reagentData[1] ), nullptr, 0 ));
									if( amount == 0 )
										break;

									bool colourCheck = reagentData.size() == 3;
									UI16 colour = colourCheck ? static_cast< UI16 >( std::stoul( oldstrutil::trim( reagentData[2] ), nullptr, 0 )) : 0;
									spells[i].AddReagent( SpellReagent( sectionId, amount, colour, colourCheck ));
								}
								break;
							case 'S':
								if( UTag == "SOUNDFX" )
								{
									auto ssecs = oldstrutil::sections( data, " " );
									if( ssecs.size() > 1 )
									{
										// This is used to load sounds from old-style spells.dfn, where soundfx are written as SOUNDFX=## ## instead of SOUNDFX=0x####
										spells[i].Effect((( static_cast< UI08 >( std::stoul( oldstrutil::trim( oldstrutil::removeTrailing( ssecs[0], "//" )), nullptr, 16 ) ) << 8 ) |
											static_cast< UI08 >( std::stoul( oldstrutil::trim( oldstrutil::removeTrailing( ssecs[1], "//" )), nullptr, 16 ))));
									}
									else
									{
										spells[i].Effect( static_cast< UI16 >( std::stoul( data, nullptr, 0 )));
									}
								}
								else if( UTag == "STATFX" )
								{
									auto ssecs = oldstrutil::sections( data, " " );
									if( ssecs.size() > 1 )
									{
										CMagicStat* stat = spells[i].StaticEffectPtr();

										stat->Effect( static_cast< UI08 >( std::stoul( oldstrutil::trim( oldstrutil::removeTrailing( ssecs[0], "//" )), nullptr, 16 )), static_cast< UI08 >( std::stoul( oldstrutil::trim( oldstrutil::removeTrailing( ssecs[ 1 ], "//" ) ), nullptr, 16 )));
										stat->Speed( static_cast< UI08 >( std::stoul( oldstrutil::trim( oldstrutil::removeTrailing( ssecs[2], "//" )), nullptr, 16 )));
										stat->Loop( static_cast< UI08 >( std::stoul( oldstrutil::trim( oldstrutil::removeTrailing( ssecs[3], "//" )), nullptr, 16 )));
									}
								}
								else if( UTag == "SCLO" )
								{
									spells[i].ScrollLow( static_cast< SI16 >( std::stoi( data, nullptr, 0 )));
								}
								else if( UTag == "SCHI" )
								{
									spells[i].ScrollHigh( static_cast< SI16 >( std::stoi( data, nullptr, 0 )));
								}
								else if( UTag == "STAMINA" )
								{
									spells[i].Stamina( static_cast< SI16 >( std::stoi( data, nullptr, 0 )));
								}
								break;
							case 'T':
								if( UTag == "TARG" )
								{
									spells[i].StringToSay( data );
								}
								else if( UTag == "TITHING" )
								{
									spells[i].Tithing( static_cast< SI32 >( std::stoi( data, nullptr, 0 )));
								}
								break;
						}
					}
				}
			}
		}
	}

#if defined( UOX_DEBUG_MODE )
	Console.Print( "Registering spells\n" );
#endif

	CJSMappingSection *spellSection = JSMapping->GetSection( SCPT_MAGIC );

	for( cScript *ourScript = spellSection->First(); !spellSection->Finished(); ourScript = spellSection->Next() )
	{
		if( ourScript )
		{
			ourScript->ScriptRegistration( "Spell" );
		}
	}
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	CMagic::DelReagents()
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Deletes the specified amount of reagents when a spell is cast
void CMagic::DelReagents( CChar *s, const CSpellInfo& spell )
{
	if( s->NoNeedReags() )
		return;

	for( const auto& reagent : spell.Reagents() )
	{
		DeleteItemAmount( s, reagent.amount, INVALIDID, reagent.colour, 0, reagent.colourCheck, false, reagent.sectionId );
	}
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	CMagic::PlaySound()
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Plays the SFX associated with a spell that is being cast
//o------------------------------------------------------------------------------------------------o
void CMagic::PlaySound( CChar *source, SI32 num )
{
	if( spells[num].Effect() != INVALIDID )
	{
		Effects->PlaySound( source, spells[num].Effect() );
	}
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	CMagic::DoStaticEffect()
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Plays the static FX associated with a spell that is being cast
//o------------------------------------------------------------------------------------------------o
void CMagic::DoStaticEffect( CChar *source, SI32 num )
{
	CMagicStat temp = spells[num].StaticEffect();
	if( temp.Effect() != INVALIDID )
	{
		Effects->PlayStaticAnimation( source, temp.Effect(), temp.Speed(), temp.Loop() );
	}
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	CMagic::DoMoveEffect()
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Plays the moving FX associated with a spell that is being cast
//o------------------------------------------------------------------------------------------------o
void CMagic::DoMoveEffect( SI32 num, CBaseObject *target, CChar *source )
{
	CMagicMove temp = spells[num].MoveEffect();

	if( temp.Effect() != INVALIDID )
	{
		Effects->PlayMovingAnimation( source, target, temp.Effect(), temp.Speed(), temp.Loop(), ( temp.Explode() == 1 ));
	}
}

void HandleCommonGump( CSocket *mSock, CScriptSection *gumpScript, UI16 gumpIndex );
//o------------------------------------------------------------------------------------------------o
//|	Function	-	CMagic::PolymorphMenu()
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Opens the polymorph menu to allow player to choose which creature to poly into
//o------------------------------------------------------------------------------------------------o
void CMagic::PolymorphMenu( CSocket *s, UI16 gmindex )
{
	std::string sect			= "POLYMORPHMENU " + oldstrutil::number( gmindex );
	CScriptSection *polyStuff	= FileLookup->FindEntry( sect, menus_def );
	if( polyStuff == nullptr )
		return;

	HandleCommonGump( s, polyStuff, gmindex );
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	CMagic::Polymorph()
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Applies effects of Polymorph spell to caster
//o------------------------------------------------------------------------------------------------o
void CMagic::Polymorph( CSocket *s, UI16 polyId )
{
	UI08 id1		= static_cast<UI08>( polyId >> 8 );
	UI08 id2		= static_cast<UI08>( polyId % 256 );
	CChar *mChar	= s->CurrcharObj();

	// store our original ID
	mChar->SetOrgId( mChar->GetId() );
	Effects->PlaySound( mChar, 0x020F );
	// Temp effect will actually switch our body for us
	Effects->TempEffect( mChar, mChar, 18, id1, id2, 0 );
	mChar->IsPolymorphed( true );
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	CMagic::LogSpell()
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Writes out spell casting details to spell.log file
//o------------------------------------------------------------------------------------------------o
void CMagic::LogSpell( std::string spell, CChar *player1, CChar *player2, const std::string &extraInfo )
{
	if( spell.empty() || !ValidateObject( player1 ))
		return;

	std::string logName = cwmWorldState->ServerData()->Directory( CSDDP_LOGS ) + "spell.log";
	std::ofstream logDestination;
	logDestination.open( logName.c_str(), std::ios::out | std::ios::app );
	if( !logDestination.is_open() )
	{
		Console.Error(oldstrutil::format( "Unable to open spell log file %s!", logName.c_str() ));
		return;
	}
	char dateTime[1024];
	RealTime( dateTime );

	logDestination << "[" << dateTime << "] ";

	std::string casterName = GetNpcDictName( player1, nullptr, NRS_SYSTEM );
	logDestination << casterName << " (serial: " << std::hex << player1->GetSerial() << " ) ";
	logDestination << "cast spell <" << spell << "> ";
	if( ValidateObject( player2 ))
	{
		std::string targetName = GetNpcDictName( player2, nullptr, NRS_SYSTEM );
		logDestination << "on player " << targetName << " (serial: " << player2->GetSerial() << " ) ";
	}
	logDestination << "Extra Info: " << extraInfo << std::endl;
	logDestination.close();
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	CMagic::Register()
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Registers a spell in the JS Engine
//o------------------------------------------------------------------------------------------------o
void CMagic::Register( cScript *toRegister, SI32 spellNumber, bool isEnabled )
{
#if defined( UOX_DEBUG_MODE )
	Console.Print( oldstrutil::format( "Registering spell number %i\n", spellNumber ));
#endif
	if( spellNumber < 0 || static_cast<size_t>( spellNumber ) >= spells.size() )
		return;

	if( toRegister == nullptr )
		return;

	spells[spellNumber].JSScript( JSMapping->GetScriptId( toRegister->Object() ));
	spells[spellNumber].Enabled( isEnabled );
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	CMagic::SetSpellStatus()
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Sets the enabled state of a given spell
//o------------------------------------------------------------------------------------------------o
void CMagic::SetSpellStatus( SI32 spellNumber, bool isEnabled )
{
	if( spellNumber < 0 || static_cast<size_t>( spellNumber ) >= spells.size() )
		return;

	spells[spellNumber].Enabled( isEnabled );
}
