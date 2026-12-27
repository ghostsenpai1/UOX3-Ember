#pragma once

#include "enums.h"
#include "cBaseObject.h"
#include "StringUtility.hpp"
#include <algorithm>
#include <array>
#include <numeric>
#include <sstream>

class CChar;
class CItem;

namespace AosResistance
{
	using AttributeGetter = SI16 ( CBaseObject::* )() const;
	int EquipmentAttribute( CChar &character, AttributeGetter getter, int cap );
	bool MagicAttributesEnabled();
	int ActiveSchoolEffect( const CBaseObject &character, UI16 spell );
	int SlayerDamageMultiplier( CChar &attacker, CChar &defender, bool spell );
	inline constexpr std::array<UI32, 28> SlayerClilocs = {
		0, 1060479, 1060470, 1060480, 1060468, 1060472, 1060462,
		1060478, 1060475, 1060467, 1060473, 1060460, 1060466, 1017396,
		1060461, 1060469, 1060477, 1060474, 1060458, 1060465,
		1060481, 1060457, 1060471, 1060463, 1060459, 1060476, 1060464, 1070855
	};
	inline constexpr std::array<const char *, 28> SlayerNames = {
		"NONE", "SILVER", "ORCSLAYING", "TROLLSLAUGHTER", "OGRETRASHING", "REPOND",
		"DRAGONSLAYING", "TERATHAN", "SNAKESBANE", "LIZARDMANSLAUGHTER", "REPTILIANDEATH",
		"DAEMONDISMISSAL", "GARGOYLESFOE", "BALRONDAMNATION", "EXORCISM",
		"OPHIDIAN", "SPIDERSDEATH", "SCORPIONSBANE", "ARACHNIDDOOM", "FLAMEDOUSING",
		"WATERDISSIPATION", "VACUUM", "ELEMENTALHEALTH", "EARTHSHATTER", "BLOODDRINKING",
		"SUMMERWIND", "ELEMENTALBAN", "FEY"
	};
	inline int ParseSlayer( const std::string &value )
	{
		const auto name = oldstrutil::upper( oldstrutil::trim( oldstrutil::removeTrailing( value, "//" )));
		for( size_t i = 0; i < SlayerNames.size(); ++i )
			if( name == SlayerNames[i] ) return static_cast<int>( i );
		// Convenient creature-family names for NPC DFNs and GM commands.
		if( name == "UNDEAD" ) return 1;
		if( name == "ORC" ) return 2;
		if( name == "TROLL" ) return 3;
		if( name == "OGRE" ) return 4;
		if( name == "HUMANOID" ) return 5;
		if( name == "DRAGON" ) return 6;
		if( name == "SNAKE" ) return 8;
		if( name == "LIZARDMAN" ) return 9;
		if( name == "REPTILE" || name == "REPTILIAN" ) return 10;
		if( name == "DAEMON" || name == "DEMON" ) return 11;
		if( name == "GARGOYLE" ) return 12;
		if( name == "BALRON" ) return 13;
		if( name == "ABYSS" ) return 14;
		if( name == "SPIDER" ) return 16;
		if( name == "SCORPION" ) return 17;
		if( name == "ARACHNID" ) return 18;
		if( name == "FIREELEMENTAL" ) return 19;
		if( name == "WATERELEMENTAL" ) return 20;
		if( name == "AIRELEMENTAL" ) return 21;
		if( name == "POISONELEMENTAL" ) return 22;
		if( name == "EARTHELEMENTAL" ) return 23;
		if( name == "BLOODELEMENTAL" ) return 24;
		if( name == "SNOWELEMENTAL" ) return 25;
		if( name == "ELEMENTAL" ) return 26;
		std::istringstream number( name );
		int id;
		std::string extra;
		if( ( number >> id ) && !( number >> extra ) && id >= 0 && id < static_cast<int>( SlayerNames.size() )) return id;
		return -1;
	}
	inline bool SlayerEnabled( int slayer, int era )
	{
		return slayer > 0 && slayer < static_cast<int>( SlayerClilocs.size() ) && ( slayer != 27 || era >= ER_ML );
	}
	inline constexpr UI08 WeaponProcDamageEffect = 45;
	bool CanWeaponProcDamage( CChar &attacker, CChar &target );
	int HitLowerAttackPenalty( CChar &character );
	int HitLowerDefensePenalty( CChar &character );
	int FasterCasting( CChar &character );
	int FasterCastRecovery( CChar &character );
	bool AllowsSpellChanneling( const CItem &item );
	bool MageWeaponEnabled( const CItem &item );
	double CastingDelay( CChar &character, double delay );
	inline double RecoveryDelay( CChar &character, double delay )
	{
		if( !MagicAttributesEnabled() ) return delay;
		// The existing DFN default is 1 second; AoS uses a six-tick recovery.
		if( delay == 1.0 ) delay = 1.5;
		return std::max( 0.0, delay - FasterCastRecovery( character ) * 0.25 );
	}

	inline int SpellManaCost( CChar &caster, int mana )
	{
		return mana * ( 100 - EquipmentAttribute( caster, &CBaseObject::GetAosLowerManaCost, 40 )) / 100;
	}
	constexpr bool RulesEnabled( int coreEra, int armorEra )
	{
		return coreEra >= ER_AOS && armorEra >= ER_AOS;
	}

	constexpr int MinimumPlayerResistance( int skill )
	{
		return skill >= 1000 ? 40 + ( skill - 1000 ) / 50 : std::max( 0, ( skill - 400 ) / 15 );
	}

	// These toggled spells store their inscription bonus plus one (zero is inactive).
	inline int ProtectionResistPenalty( const CBaseObject &object )
	{
		const int protection = object.GetTag( "AosProtection" ).m_IntValue;
		return protection > 0 ? 350 - std::clamp( protection - 1, 0, 6 ) * 10 : 0;
	}

	inline int SpellResistanceModifier( const CBaseObject &object, WeatherType type )
	{
		int modifier = 0;
		const int reactive = object.GetTag( "AosReactiveArmor" ).m_IntValue;
		const int reflection = object.GetTag( "AosMagicReflection" ).m_IntValue;
		const int protection = object.GetTag( "AosProtection" ).m_IntValue;
		if( reactive > 0 ) modifier += type == PHYSICAL ? 15 + std::clamp( reactive - 1, 0, 6 ) : -5;
		if( reflection > 0 ) modifier += type == PHYSICAL ? -25 + std::clamp( reflection - 1, 0, 6 ) : 10;
		if( protection > 0 && type == PHYSICAL ) modifier += -15 + std::clamp( protection - 1, 0, 6 );
		return modifier;
	}

	constexpr bool Enabled( int armorEra, WeatherType type )
	{
		return armorEra >= ER_AOS && ( type == PHYSICAL || type == HEAT || type == COLD || type == POISON || type == LIGHTNING );
	}

	constexpr int Effective( int total, int playerCap, bool npc )
	{
		return std::clamp( total, 0, npc ? 100 : std::clamp( playerCap, 0, 100 ));
	}

	constexpr float Reduce( float damage, int resistance )
	{
		return damage * ( 1.0f - std::clamp( resistance, 0, 100 ) / 100.0f );
	}

	// DFN order: physical, fire, cold, poison, energy. Persistent object tags
	// hold the damage profile across world saves and allow script access.
	using DamageProfile = std::array<int, 5>;
	inline constexpr std::array<WeatherType, 5> DamageTypes = { PHYSICAL, HEAT, COLD, POISON, LIGHTNING };
	inline constexpr std::array<const char *, 5> DamageTags = { "AosDamagePhysical", "AosDamageFire", "AosDamageCold", "AosDamagePoison", "AosDamageEnergy" };
	inline constexpr const char *DamageProfileTag = "AosDamageDefined";

	inline void SetDamageTag( CBaseObject &object, const char *name, int value )
	{
		TAGMAPOBJECT tag{};
		tag.m_ObjectType = TAGMAP_TYPE_INT;
		tag.m_IntValue = value;
		object.SetTag( name, tag );
	}

	inline bool SetDamagePercent( CBaseObject &object, size_t index, const std::string &value )
	{
		std::istringstream input( value );
		int percent;
		std::string extra;
		if( index >= DamageTags.size() || !( input >> percent ) || percent < 0 || percent > 100 || ( input >> extra ))
			return false;
		SetDamageTag( object, DamageTags[index], percent );
		SetDamageTag( object, DamageProfileTag, 1 );
		return true;
	}

	inline bool SetDamageProfile( CBaseObject &object, std::string value )
	{
		std::replace( value.begin(), value.end(), ',', ' ' );
		std::istringstream input( value );
		DamageProfile profile{};
		std::string extra;
		for( auto &percent : profile )
		{
			if( !( input >> percent ) || percent < 0 || percent > 100 )
				return false;
		}
		if( ( input >> extra ) || std::accumulate( profile.begin(), profile.end(), 0 ) != 100 )
			return false;
		for( size_t i = 0; i < profile.size(); ++i )
			SetDamageTag( object, DamageTags[i], profile[i] );
		SetDamageTag( object, DamageProfileTag, 1 );
		return true;
	}

	inline bool HasDamageProfile( const CBaseObject &object )
	{
		return object.GetTag( DamageProfileTag ).m_IntValue == 1;
	}

	inline DamageProfile GetDamageProfile( const CBaseObject &object )
	{
		if( !HasDamageProfile( object ))
			return { 100, 0, 0, 0, 0 };
		DamageProfile profile{};
		for( size_t i = 0; i < profile.size(); ++i )
			profile[i] = std::clamp( static_cast<int>( object.GetTag( DamageTags[i] ).m_IntValue ), 0, 100 );
		const int total = std::accumulate( profile.begin(), profile.end(), 0 );
		if( total <= 100 )
			profile[0] += 100 - total;
		else
		{
			// Individually specified percentages cannot inflate total attack damage.
			int cumulative = 0, allocated = 0;
			for( auto &percent : profile )
			{
				cumulative += percent;
				const int next = cumulative * 100 / total;
				percent = next - allocated;
				allocated = next;
			}
		}
		return profile;
	}
}
