#pragma once

#include "enums.h"
#include <algorithm>

namespace AosResistance
{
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
}
