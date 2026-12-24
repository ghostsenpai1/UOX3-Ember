/// <reference path="../../definitions.d.ts" />
// @ts-check
// Spell 53: Mana Vampire (script 653)
function CastSpell( caster, sourceChar, target, mSpell, targX, targY, targZ )
{
	if( !TriggerEvent( 6000, "CheckResist", caster, target, 7 ))
	{
		var stolenMana = Math.min( 40, target.mana );
		target.mana -= stolenMana;
		caster.mana += stolenMana;
	}
}

