function onDamage( damaged, attacker, damageValue, damageType )
{
	if( !ValidateObject( damaged ) || !ValidateObject( attacker ) || damaged.GetTempTag( "applyingReducedDamage" ) || damageValue <= 0 )
		return true;

	// On first hit, summon Silvani
	if( damaged.GetTag( "SilvaniSummoned" ) != 1 )
	{
		damaged.TextMessage( "Come forth my Queen!" );
		let x = damaged.x + 1;
		let y = damaged.y + 1;
		let z = damaged.z;
		var map = damaged.worldnumber;
		let instance = damaged.instanceID;

		let queen = SpawnNPC( "silvani", x, y, z, map, instance, false );
		if( ValidateObject( queen ))
		{
			queen.SetTag( "LordOaksSerial", damaged.serial.toString() );
			TriggerEvent(7500,"RegisterChampionHelper",damaged,queen);
			damaged.SetTag( "SilvaniSerial", queen.serial.toString() );
			damaged.SetTag( "SilvaniSummoned", 1 );
		}
	}

	// If Silvani is alive, reduce damage drastically
	let silvaniSerial = parseInt( damaged.GetTag( "SilvaniSerial" ));
	if( silvaniSerial )
	{
		let silvani = CalcCharFromSer( silvaniSerial );

		// 20% chance to summon Pixies
		if( ValidateObject( silvani ) && !silvani.dead && RandomNumber( 1, 100 ) <= 20 )
		{
			TriggerEvent( 3232, "SummonPixiesOn", silvani, attacker );
		}

		if( ValidateObject( silvani ) && !silvani.dead )
		{
			let reducedDamage = Math.ceil( damageValue * 0.1 ); // 90% damage reduction
			// Damage invokes onDamage again, so guard the replacement hit against re-entry.
			damaged.SetTempTag( "applyingReducedDamage", 1 );
			try
			{
				damaged.Damage( reducedDamage, damageType, attacker, true );
			}
			finally
			{
				if( ValidateObject( damaged ))
					damaged.SetTempTag( "applyingReducedDamage", null );
			}
			return false; // prevent default damage
		}
	}

	return true; // full damage if Queen is dead or not found
}

// Handle draining of health, stamina and mana on attack
function onAttack( pAttacker, pDefender, hitStatus, hitLoc, damageDealt )
{
	if( !hitStatus || !ValidateObject( pAttacker ) || !ValidateObject( pDefender ) || pAttacker.dead || pDefender.dead )
		return;

	if( RandomNumber( 1, 100 ) <= 25 ) // 25% chance to drain
	{
		// Amount to drain from target
		var drainAmount = RandomNumber( 20, 30 );

		switch( RandomNumber( 1, 3 )) // 33% chance to drain either health, stamina or mana
		{
			case 1: // Health
				var oldHealth = pDefender.health;
				pDefender.Damage( Math.min( drainAmount, oldHealth ), 1, pAttacker );
				// Recover only the health actually drained, and never more than maximum health.
				var drainedHealth = ValidateObject( pDefender ) ? Math.max( 0, oldHealth - pDefender.health ) : Math.min( drainAmount, oldHealth );
				if( ValidateObject( pAttacker ) && !pAttacker.dead )
					pAttacker.health = Math.min( pAttacker.maxhp, pAttacker.health + drainedHealth );

				if( ValidateObject( pDefender ) && !pDefender.npc && pDefender.socket && pDefender.online )
				{
					pAttacker.TextMessage( GetDictionaryEntry( 9069 ), false, 0, 5, pDefender.serial ); // I can grant life, and I can sap it as easily.
				}
				break;
			case 2: // Stamina
				var drainedStamina = Math.min( drainAmount, pDefender.stamina );
				pAttacker.stamina = Math.min( pAttacker.maxstamina, pAttacker.stamina + drainedStamina );
				pDefender.stamina -= drainedStamina;
				if( !pDefender.npc && pDefender.socket && pDefender.online )
				{
					pAttacker.TextMessage( GetDictionaryEntry( 9070 ), false, 0, 5, pDefender.serial ); // You'll go nowhere, unless I deem it should be so.
				}
				break;
			case 3: // Mana
				var drainedMana = Math.min( drainAmount, pDefender.mana );
				pAttacker.mana = Math.min( pAttacker.maxmana, pAttacker.mana + drainedMana );
				pDefender.mana -= drainedMana;
				if( !pDefender.npc && pDefender.socket && pDefender.online )
				{
					pAttacker.TextMessage( GetDictionaryEntry( 9071 ), false, 0, 5, pDefender.serial ); // Your power is mine to use as I will.
				}
				break;
			default:
				break;
		}
	}
}
