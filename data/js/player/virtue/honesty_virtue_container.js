/// <reference path="../../definitions.d.ts" />
// @ts-check

/** @type { ( item: Item, dropper: Character, dest: Item ) => number } */
function onDropItemOnItem( iDropped, cDropper, iDroppedOn )
{
	if( !ValidateObject( iDropped ) || !ValidateObject( cDropper ) || !ValidateObject( iDroppedOn ))
	{
		return 0;
	}

	var questFlag = iDropped.GetTag( "HonestyQuest" );
	if( questFlag !== 1 && questFlag !== "1" )
	{
		if(cDropper.socket) cDropper.SysMessage(GetDictionaryEntry(30144,cDropper.socket.language));
		return 0;
	}

	var boxTown = iDroppedOn.GetTag( "HonestyTownBox" );
	if( Number( iDroppedOn.GetTag( "LostTownBox" )) !== 1 || !boxTown || !cDropper.InRange( iDroppedOn, 2 ) || !cDropper.CanSee( iDroppedOn ))
	{
		return 0;
	}

	return TriggerEvent( 8027, "HonestyTurnInLostItem", cDropper, iDropped, boxTown.toString() ) ? 2 : 0;
}

function onUseChecked(player,box)
{
	return false;
}
