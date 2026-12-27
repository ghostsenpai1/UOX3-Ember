/// <reference path="../../definitions.d.ts" />
// @ts-check
// Helper function to calculate final spell damage based on a specified base damage, whether
// spell was resisted, and whether caster's eval int is higher than target's magic resistance
function RollAosSpellDamage( spellId, fallbackDamage )
{
	// Base damage before Eval Int, intelligence, inscription, SDI or resistance.
	switch( spellId )
	{
		case 5: return RandomNumber( 11, 14 ); // Magic Arrow
		case 12: return RandomNumber( 18, 22 ); // Harm
		case 18: return RandomNumber( 20, 24 ); // Fireball
		case 30: return RandomNumber( 24, 27 ); // Lightning
		case 42: // Energy Bolt
		case 43: return RandomNumber( 41, 45 ); // Explosion
		case 51: return RandomNumber( 49, 53 ); // Flame Strike
		case 49: // Chain Lightning
		case 55: return RandomNumber( 52, 56 ); // Meteor Swarm
		default: return fallbackDamage;
	}
}

function GetAosSpellDamageIncrease( caster )
{
	return TriggerEvent( 6004, "GetAosEquipmentAttribute", caster, "aosSpellDamageIncrease", 65535 );
}

function CalcAosSpellDamage( caster, baseDmg, playerVsPlayer )
{
	var inscription = caster.skills.inscription;
	var inscriptionBonus = Math.floor(( inscription + 1000 * Math.floor( inscription / 1000 )) / 200 );
	var intBonus = Math.floor( caster.intelligence / 10 );
	var sdi = GetAosSpellDamageIncrease( caster );
	if( playerVsPlayer ) sdi = Math.min( sdi, 15 );
	var evalScale = 30 + Math.floor( caster.skills.evaluatingintel * 9 / 100 );
	return Math.min( 32767, Math.max( 0, Math.floor( baseDmg * ( 100 + inscriptionBonus + intBonus + sdi ) * evalScale / 10000 )));
}

function CalcFinalSpellDamage( caster, target, baseDmg, spellResisted )
{
	if( EraStringToNum( GetServerSetting( "CoreShardEra" )) >= EraStringToNum( "aos" ) &&
		EraStringToNum( GetServerSetting( "ArmorCalculation" )) >= EraStringToNum( "aos" ))
	{
		var spellDamage = CalcAosSpellDamage( caster, baseDmg, !caster.npc && ValidateObject( target ) && !target.npc );
		return Math.min( 32767, spellDamage * ( ValidateObject( target ) ? caster.GetAosSlayerMultiplier( target ) : 1 ));
	}
	if( spellResisted )
	{
		// Spell resisted - halve the damage
		baseDmg = Math.round( baseDmg / 2 );
	}

	var casterEval = caster.skills.evaluatingintel;
	var targetResist = target.skills.magicresistance + ( target.race.magicResistance * 10 );

	// Add damage bonus/penalty based on caster's eval int vs target's resist
	if( targetResist > casterEval )
	{
		// Target's resistance is higher - apply penalty to spell damage
		baseDmg *= (((( casterEval / 10 ) - ( targetResist / 10 )) / 200 ) + 1 );
	}
	else
	{
		// Caster's eval int is higher - apply bonus to spell damage
		baseDmg *= ((( casterEval - targetResist ) / 500 ) + 1 );
	}

	return Math.round( baseDmg );
}
