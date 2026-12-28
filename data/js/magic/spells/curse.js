/// <reference path="../../definitions.d.ts" />
// @ts-check
// Spell 27: Curse (script 627)
function CastSpell( caster, sourceChar, target, mSpell, targX, targY, targZ )
{
	var curseAmount = Math.floor( caster.skills.magery / 100 );
	if( TriggerEvent( 6005, "IsAosCombatEra" ))
		DoTempEffect( 0, caster, target, 12,
			TriggerEvent( 6000, "AosStatOffset", caster, target, 0, true, true ),
			TriggerEvent( 6000, "AosStatOffset", caster, target, 1, true, false ),
			TriggerEvent( 6000, "AosStatOffset", caster, target, 2, true, false ));
	else
		DoTempEffect( 0, caster, target, 12, curseAmount, curseAmount, curseAmount );
	if( TriggerEvent( 6005, "IsAosCombatEra" ) && !caster.npc && !target.npc )
		target.SetTag( "AosCurse", 1 );
}

