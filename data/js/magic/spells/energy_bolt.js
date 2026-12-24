/// <reference path="../../definitions.d.ts" />
// @ts-check
// Spell 42: Energy Bolt (script 642)
function CastSpell( caster, sourceChar, target, mSpell, targX, targY, targZ )
{
	TriggerEvent( 6005, "ScheduleSpellDamage", caster, sourceChar, target, mSpell, 6, false );
}

