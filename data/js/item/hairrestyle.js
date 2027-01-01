/// <reference path="../definitions.d.ts" />
// @ts-check

function onUseChecked( pUser, iUsed )
{
	const socket = pUser.socket;
	if( !socket ) return false;
	if( GetPackOwner( iUsed, 0 ) != pUser )
	{
		socket.SysMessage( GetDictionaryEntry( 1763, socket.language ));
		return false;
	}
	if( pUser.dead || pUser.isPolymorphed || pUser.isIncognito || pUser.isDisguised ) return false;
	if( !pUser.isGM && !TriggerEvent( 8039, "IsPlayableBody", pUser.id )) return false;
	const styles = TriggerEvent( 8038, "GetHairStyles", pUser.id );
	if( !Array.isArray( styles )) return false;
	socket.tempObj = iUsed;
	const gump = new Gump;
	gump.AddPage( 0 );
	gump.AddBackground( 100, 10, 400, 385, 0xA28 );
	gump.AddHTMLGump( 100, 25, 400, 35, false, false, "<CENTER>" + GetDictionaryEntry( 2075, socket.language ) + "</CENTER>" );
	gump.AddButton( 130, 340, 0xfa5, 0xfa7, 1, 0, 0 );
	gump.AddHTMLGump( 165, 342, 90, 35, false, false, GetDictionaryEntry( 2090, socket.language ));
	gump.AddButton( 265, 340, 0xfa5, 0xfa7, 1, 0, 1 );
	gump.AddHTMLGump( 300, 342, 90, 35, false, false, "Bald" );
	const pages = Math.max( 1, Math.ceil( styles.length / 10 ));
	for( let page = 0; page < pages; ++page )
	{
		gump.AddPage( page + 1 );
		for( let i = 0; i < 10 && page * 10 + i < styles.length; ++i )
		{
			const style = styles[page * 10 + i];
			const x = 125 + ( i % 2 ) * 185;
			const y = 60 + Math.floor( i / 2 ) * 50;
			gump.AddButton( x, y + 10, 0xfa5, 0xfa7, 1, 0, style + 2 );
			gump.AddPicture( x + 40, y, style );
			gump.AddHTMLGump( x + 90, y + 10, 85, 25, false, false, "0x" + style.toString( 16 ).toUpperCase() );
		}
		if( page > 0 ) gump.AddButton( 130, 310, 0xfae, 0xfb0, 0, page, 0 );
		if( page + 1 < pages ) gump.AddButton( 440, 310, 0xfa5, 0xfa7, 0, page + 2, 0 );
	}
	gump.Send( socket );
	gump.Free();
	return false;
}

function onGumpPress( socket, buttonID )
{
	if( !socket || buttonID === 0 ) return;
	const player = socket.currentChar;
	const deed = socket.tempObj;
	if( !ValidateObject( player ) || !ValidateObject( deed ) || GetPackOwner( deed, 0 ) != player ) return;
	if( player.dead || player.isPolymorphed || player.isIncognito || player.isDisguised ) return;
	if( !player.isGM && !TriggerEvent( 8039, "IsPlayableBody", player.id )) return;
	const hair = player.FindItemLayer( 0x0B );
	const style = buttonID === 1 ? 0 : buttonID - 2;
	if( style !== 0 && !TriggerEvent( 8038, "ValidHairStyle", style, player.id )) return;
	if( style === 0 && !ValidateObject( hair ))
	{
		socket.SysMessage( GetDictionaryEntry( 2078, socket.language ));
		return;
	}
	if( style !== 0 && ValidateObject( hair ))
	{
		socket.SysMessage( GetDictionaryEntry( 2076, socket.language ));
		return;
	}
	const result = TriggerEvent( 8038, "ApplyTweakAppearance", player, "hairStyle", style, player.id, true, false );
	if( result !== "OK" )
	{
		socket.SysMessage( GetDictionaryEntry( 2077, socket.language ));
		return;
	}
	// Going bald does not consume the restyle deed, matching the original behavior.
	if( style !== 0 ) deed.Delete();
	player.Refresh();
}
