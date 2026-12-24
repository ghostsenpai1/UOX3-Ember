/// <reference path="../../definitions.d.ts" />
// @ts-check
// Spell 5: Magic Arrow (script 605)
function CastSpell( caster, sourceChar, target, mSpell, targX, targY, targZ )
{
	var baseDamage = TriggerEvent( 6005, "GetFinalSpellDamage", caster, target, mSpell );
	TriggerEvent( 6005, "ScheduleSpellImpact", sourceChar, target, mSpell.id, baseDamage, 5, false, true );
}

