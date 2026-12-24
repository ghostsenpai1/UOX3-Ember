/// <reference path="../../definitions.d.ts" />
// @ts-check
// Spell 56: Polymorph (script 656)
function CastSpell( caster, sourceChar, target, mSpell, targX, targY, targZ )
{
	var sock = caster.socket;
	if( caster.isPolymorphed || caster.isIncognito || caster.isDisguised || caster.id == 0x00b8 || caster.id == 0x00b7 )
	{
		if( sock != null )
		{
			sock.SysMessage( GetDictionaryEntry( caster.isPolymorphed ? 1637
				: ( caster.isIncognito ? 1673 : ( caster.isDisguised ? 9233 : 1671 )), sock.language ));
		}
		return;
	}
	if( sock != null )
	{
		sock.SendAddMenu( 8192 );
	}
}

