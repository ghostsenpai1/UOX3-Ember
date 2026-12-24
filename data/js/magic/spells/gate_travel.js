/// <reference path="../../definitions.d.ts" />
// @ts-check
// Spell 52: Gate Travel (script 652)
function CastSpell( caster, sourceChar, target, mSpell, targX, targY, targZ )
{
	if( !ValidateObject( target ) || !target.isItem )
		return;

	var sock = caster.socket;
	if( TriggerEvent( 6005, "IsOverloadedForTravel", caster ))
	{
		if( sock != null )
		{
			sock.SysMessage( GetDictionaryEntry( 680, sock.language ));
			sock.SysMessage( GetDictionaryEntry( 681, sock.language ));
		}
		return;
	}

	var destination = TriggerEvent( 6005, "ResolveTravelDestination", caster, target );
	if( destination == null )
	{
		if( sock != null )
		{
			sock.SysMessage( GetDictionaryEntry( target.GetTag( "multiSerial" ) ? 2062 : 679, sock.language ));
		}
		return;
	}

	if( destination.instance != caster.instanceID && ( target.type == 7 || target.GetTag( "multiSerial" )))
	{
		if( sock != null )
		{
			sock.SysMessage( GetDictionaryEntry( 2064, sock.language ));
		}
		return;
	}

	if( !TriggerEvent( 6005, "CanTravelToDestination", caster, destination ))
		return;

	caster.Gate( destination.x, destination.y, destination.z, destination.world, destination.instance );
}

