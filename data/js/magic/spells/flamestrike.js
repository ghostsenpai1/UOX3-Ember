/// <reference path="../../definitions.d.ts" />
// @ts-check
// Spell 51: Flamestrike (script 651)
function CastSpell( caster, sourceChar, target, mSpell, targX, targY, targZ )
{
	TriggerEvent( 6005, "ScheduleSpellDamage", caster, caster, target, mSpell, 5, false );
}

