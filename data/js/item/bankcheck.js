/// <reference path="../definitions.d.ts" />
// @ts-check
// Bank Checks (by Xuri)
// v1.02
// Last Updated: 5. July 2021

/** @type { ( user: Character, iUsing: Item ) => boolean } */
function onUseChecked( pUser, iUsed )
{
	var pSock = pUser.socket;
	var bankBox = pUser.FindItemLayer( 29 );
	if( ValidateObject( bankBox ) && iUsed.container && iUsed.container.serial == bankBox.serial )
	{
		const questGrant = Number( iUsed.GetTag( "ClassicQuestGrantQuest" )) || 0;
		if( questGrant && Number( iUsed.GetTag( "ClassicQuestGrantOwner" )) != pUser.serial ) return false;
		const checkSize = Number( iUsed.GetTag( "CheckSize" ));
		if( !Number.isSafeInteger( checkSize ) || checkSize <= 0 ) return false;
		const numOfGoldPiles = Math.ceil( checkSize / 65535 );
		if( bankBox.totalItemCount - 1 + numOfGoldPiles > bankBox.maxItems )
		{
			pSock.SysMessage( GetDictionaryEntry( 1818, pSock.language ));
			return false;
		}
		// Do not consume the check or advance a quest if part of the deposit fails.
		const created = [];
		let remainingGold = checkSize;
		while( remainingGold > 0 )
		{
			const amount = Math.min( remainingGold, 65535 );
			const pile = CreateDFNItem( pSock, pUser, "0x0EED", amount, "ITEM", false );
			if( !ValidateObject( pile ))
			{
				for( const gold of created ) if( ValidateObject( gold )) gold.Delete();
				return false;
			}
			created.push( pile );
			pile.container = bankBox;
			if( !ValidateObject( pile.container ) || pile.container.serial != bankBox.serial )
			{
				for( const gold of created ) if( ValidateObject( gold )) gold.Delete();
				return false;
			}
			remainingGold -= amount;
		}
		const checkSection = String( iUsed.sectionID );
		const checkSerial = String( iUsed.serial );
		if( questGrant && !TriggerEvent( 5800, "ClassicQuestEvent", pUser, "cashCheck", checkSection, 1, checkSerial ))
		{
			for( const gold of created ) if( ValidateObject( gold )) gold.Delete();
			return false;
		}
		pUser.TextMessage( GetDictionaryEntry( 2703, pSock.language ) + " " + checkSize, false, 0x096a ); // Gold was deposited in your account:
		if( ValidateObject( iUsed )) iUsed.Delete();
		if( !questGrant ) TriggerEvent( 5800, "ClassicQuestEvent", pUser, "cashCheck", checkSection, 1, checkSerial );
	}
	else
	{
		pSock.SysMessage( GetDictionaryEntry( 2702, pSock.language )); // That must be in your bank box to use it.
	}
	return false;
}

// Display value of bank check
/** @type { ( myObj: BaseObject, pSocket: Socket ) => string } */
function onTooltip( bankCheck )
{
	var tooltipText = "";
	var checkSize = bankCheck.GetTag( "CheckSize" );
	// 2793=Value: %i
	tooltipText = GetDictionaryEntry( 2793 ).replace( /%i/gi, checkSize ); // Value: %i
	bankCheck.SetTempTag( "clilocTooltip", 1042971 ); // ~1_NOTHING~
	return tooltipText;
}

// Show value as part of name if tooltips are disabled
const aosTooltipsEnabledClient = GetClientFeature( 4 );
const aosTooltipsEnabledServer = GetServerFeature( 5 );
/** @type { ( myObj: BaseObject, nameRequester: Character, requestSource: number ) => string } */
function onNameRequest( bankCheck, pUser )
{
	// Default name
	var nameString = bankCheck.name;

	if( !aosTooltipsEnabledClient && !aosTooltipsEnabledServer )
	{
		nameString = bankCheck.name + " " + GetDictionaryEntry( 2794, pUser.socket.language ).replace( /%i/gi, bankCheck.GetTag( "CheckSize" )); // for %i gold
	}

	return nameString;
}
