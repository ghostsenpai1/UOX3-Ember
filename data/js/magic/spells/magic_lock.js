/// <reference path="../../definitions.d.ts" />
// @ts-check
// Spell 19: Magic Lock (script 619)
function CastSpell( caster, sourceChar, target, mSpell, targX, targY, targZ )
{
	if( !ValidateObject( target ) || !target.isItem )
		return;

	var sock = caster.socket;
	if(( target.type == 1 || target.type == 12 || target.type == 63 ) && target.id != 0x0e75 && !ValidateObject( target.multi ))
	{
		target.type = target.type == 1 ? 8 : ( target.type == 12 ? 13 : 64 );
		target.SetMoreVar( "morey", 2, 1 );
		target.SetMoreVar( "morey", 3, Math.floor( caster.skills.magery / 20 ));
		target.SetMoreVar( "morey", 4, Math.floor( caster.skills.magery / 10 ));
		DoTempEffect( 1, caster, target, 50, Math.floor( caster.skills.magery / 100 ) + Math.floor( caster.skills.magery / 25 ), 0, 0 );
		caster.SoundEffect( mSpell.soundEffect, true );
		target.StaticEffect( 0x373a, 0, 0x0f );
		target.Refresh();
	}
	else if( sock != null )
	{
		sock.SysMessage( GetDictionaryEntry( 669, sock.language ));
	}
}

