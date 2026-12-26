/// <reference path="../../definitions.d.ts" />
// @ts-check
// Helper function to calculate final spell damage based on a specified base damage, whether
// spell was resisted, and whether caster's eval int is higher than target's magic resistance
function CalcFinalSpellDamage( caster, target, baseDmg, spellResisted )
{
	if( EraStringToNum( GetServerSetting( "CoreShardEra" )) >= EraStringToNum( "aos" ) &&
		EraStringToNum( GetServerSetting( "ArmorCalculation" )) >= EraStringToNum( "aos" ))
	{
		// AoS direct spell scaling uses the caster's skills, not the victim's Resist Spells roll.
		var inscription = caster.skills.inscription;
		var inscriptionBonus = Math.floor(( inscription + 1000 * Math.floor( inscription / 1000 )) / 200 );
		var intBonus = Math.floor( caster.intelligence / 10 );
		var evalScale = 30 + Math.floor( caster.skills.evaluatingintel * 9 / 100 );
		return Math.max( 0, Math.floor( baseDmg * ( 100 + inscriptionBonus + intBonus ) * evalScale / 10000 ));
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
