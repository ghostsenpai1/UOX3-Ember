/// <reference path="../../definitions.d.ts" />
// @ts-check
// Spell 33: Blade Spirits (script 633)
function CastSpell( caster, sourceChar, target, mSpell, targX, targY, targZ )
{
	TriggerEvent( 6005, "SummonMagicCreature", caster, "bladespirit-summon", targX, targY, targZ, false, target );
}

