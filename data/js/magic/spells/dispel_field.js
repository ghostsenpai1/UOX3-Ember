/// <reference path="../../definitions.d.ts" />
// @ts-check
// Spell 34: Dispel Field (script 634)
function CastSpell( caster, sourceChar, target, mSpell, targX, targY, targZ )
{
	if( ValidateObject( target ) && target.isItem && target.decayable && target.isDispellable )
	{
		caster.SoundEffect( 0x0201, true );
		target.Delete();
	}
}

