/// <reference path="../../definitions.d.ts" />
// @ts-check
// Spell 14: Magic Untrap (script 614)
function CastSpell( caster, sourceChar, target, mSpell, targX, targY, targZ )
{
	if( !ValidateObject( target ) || !target.isItem )
		return;

	var sock = caster.socket;
	if( target.isContType && target.GetMoreVar( "morez", 1 ) == 1 )
	{
		if( RandomNumber( 1, 100 ) <= 50 + Math.floor( caster.skills.magery / 10 ) - target.GetMoreVar( "morez", 3 ))
		{
			target.SetMoreVar( "morez", 1, 0 );
			caster.SoundEffect( mSpell.soundEffect, true );
			target.StaticEffect( 0x373a, 0, 0x0f );
			if( sock != null )
			{
				sock.SysMessage( GetDictionaryEntry( 664, sock.language ));
			}
		}
		else if( sock != null )
		{
			sock.SysMessage( GetDictionaryEntry( 665, sock.language ));
		}
	}
	else if( sock != null )
	{
		sock.SysMessage( GetDictionaryEntry( target.isContType ? 667 : 668, sock.language ));
	}
}

