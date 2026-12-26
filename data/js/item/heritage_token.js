// Shared Ember heritage redemption. Register new token sections and catalogs
// here as future anniversary collections become available.
var heritageCatalogs = {
	ember_heritage_token: {
		title: "Ember Heritage Collection", minimumEra: "ml", rewards: [
			{ section: "ember_heritage_vase", label: "Heritage vase", graphic: 0x0b46, hue: 2215, era: "ml" },
			{ section: "ember_heritage_portrait", label: "Heritage portrait", graphic: 0x0ee7, hue: 0, era: "ml" },
			{ section: "ember_heritage_statue", label: "Heritage statue", graphic: 0x1228, hue: 1305, era: "ml" },
			{ section: "ember_heritage_pedestal", label: "Heritage pedestal", graphic: 0x1223, hue: 0, era: "ml" }
		]
	},
	ember_seventh_anniversary_token: {
		title: "Ember Seventh Anniversary", minimumEra: "aos", rewards: [
			{ section: "ember_seventh_emberguard_leggings", label: "Emberguard leggings", graphic: 0x1411, hue: 2215, era: "aos" },
			{ section: "ember_seventh_crimson_bloom", label: "Crimson remembrance bloom", graphic: 0x0c37, hue: 0x0021, era: "aos" },
			{ section: "ember_seventh_wayfarer_crossbow", label: "Wayfarer's crossbow", graphic: 0x0f4f, hue: 0, era: "aos" },
			{ section: "ember_seventh_tapestry_deed", label: "Remembrance tapestry deed", graphic: 0x0eaa, hue: 0, era: "aos" },
			{ section: "ember_seventh_hearth_deed", label: "Ember hearth deed", graphic: 0x0e31, hue: 0, era: "aos" },
			{ section: "ember_seventh_dawnblade", label: "Dawnkeeper blade", graphic: 0x0f61, hue: 0, era: "aos" },
			{ section: "ember_seventh_sentinel_helm", label: "Ember sentinel kabuto", graphic: 0x236c, hue: 1305, era: "se" }
		]
	},
	ember_eighth_anniversary_token: {
		title: "Ember Eighth Anniversary", minimumEra: "ml", rewards: [
			{ section: "ember_eighth_spirit_helm", label: "Helm of the guiding flame", graphic: 0x1412, hue: 1230, era: "ml" },
			{ section: "ember_eighth_valor_gauntlets", label: "Ember oathkeeper gauntlets", graphic: 0x1414, hue: 0, era: "ml" },
			{ section: "ember_eighth_ward_shield", label: "Shield of the hearthward", graphic: 0x1b76, hue: 2215, era: "ml" },
			{ section: "ember_eighth_healing_basin_deed", label: "Ember healing basin deed", graphic: 0x30e1, hue: 0, era: "ml" },
			{ section: "ember_eighth_grimoire", label: "Emberkeeper grimoire", graphic: 0x0efa, hue: 1231, era: "ml" },
			{ section: "dawnsmusicbox", label: "Music box", graphic: 0x2af9, hue: 0, era: "ml" },
			{ section: "ember_eighth_quiver", label: "Ember anniversary quiver", graphic: 0x2fb7, hue: 2215, era: "ml" }
		]
	}
};
var heritagePageSize = 6;
var heritageEnabled = true;

function HeritageEraAvailable( era )
{
	return EraStringToNum( GetServerSetting( "CoreShardEra" )) >= EraStringToNum( era );
}

function HeritageInBackpack( player, item )
{
	if( !ValidateObject( player ) || !ValidateObject( player.pack ) || !ValidateObject( item )) return false;
	var parent = item.container;
	for( var depth = 0; depth < 32 && ValidateObject( parent ) && parent.isItem; depth++ )
	{
		if( parent.serial == player.pack.serial ) return true;
		parent = parent.container;
	}
	return false;
}

function HeritageCatalog( token )
{
	if( !ValidateObject( token )) return null;
	var key = String( token.sectionID ).toLowerCase();
	return Object.prototype.hasOwnProperty.call( heritageCatalogs, key ) ? heritageCatalogs[key] : null;
}

function HeritageAvailable( player, token, catalog )
{
	return heritageEnabled && ValidateObject( player ) && player.socket && !player.npc && !player.dead &&
		catalog && HeritageEraAvailable( catalog.minimumEra ) && HeritageInBackpack( player, token ) &&
		token.amount == 1 && !token.GetTag( "EmberHeritagePending" );
}

function HeritageClear( player )
{
	for( var key of [ "Token", "Nonce", "Page", "Choice", "Expires" ] ) player.SetTempTag( "EmberHeritage" + key, null );
}

function HeritageButtonBase( player )
{
	var previous = Number( player.GetTempTag( "EmberHeritageNonce" ));
	var base = RandomNumber( 1, 1000000 ) * 100;
	if( base == previous ) base += 100;
	player.SetTempTag( "EmberHeritageNonce", base );
	player.SetTempTag( "EmberHeritageExpires", String( Date.now() + 300000 ));
	return base;
}

function HeritageDrawReward( gump, reward, x, y )
{
	if( reward.hue ) gump.AddPictureColor( x, y, reward.graphic, reward.hue );
	else gump.AddPicture( x, y, reward.graphic );
}

function HeritageShowCatalog( player, catalog, page )
{
	var totalPages = Math.max( 1, Math.ceil( catalog.rewards.length / heritagePageSize ));
	page = Math.max( 0, Math.min( totalPages - 1, page || 0 ));
	var base = HeritageButtonBase( player );
	player.SetTempTag( "EmberHeritagePage", page );
	player.SetTempTag( "EmberHeritageChoice", null );
	var gump = new Gump();
	gump.AddPage( 0 );
	gump.AddBackground( 0, 0, 460, 500, 2600 );
	gump.AddText( 24, 18, 1152, catalog.title );
	gump.AddText( 24, 42, 1152, "Select one keepsake. Your token is spent only on confirmation." );
	for( var i = 0; i < heritagePageSize; i++ )
	{
		var reward = catalog.rewards[page * heritagePageSize + i];
		if( !reward ) break;
		var y = 72 + i * 62;
		if( HeritageEraAvailable( reward.era )) gump.AddButton( 24, y + 12, 4005, 4007, 1, 0, base + i + 1 );
		else gump.AddText( 330, y + 12, 1152, "Later era" );
		HeritageDrawReward( gump, reward, 72, y );
		gump.AddText( 160, y + 12, 1152, reward.label );
	}
	if( page > 0 ) gump.AddButton( 24, 455, 4014, 4016, 1, 0, base + 90 );
	gump.AddText( 120, 455, 1152, "Page " + ( page + 1 ) + " / " + totalPages );
	if( page + 1 < totalPages ) gump.AddButton( 320, 455, 4005, 4007, 1, 0, base + 91 );
	gump.Send( player.socket );
	gump.Free();
}

function HeritageShowConfirmation( player, catalog, choice )
{
	var reward = catalog.rewards[choice];
	var base = HeritageButtonBase( player );
	player.SetTempTag( "EmberHeritageChoice", choice + 1 );
	var gump = new Gump();
	gump.AddPage( 0 );
	gump.AddBackground( 0, 0, 400, 245, 2600 );
	gump.AddText( 24, 18, 1152, "Confirm your heritage reward" );
	HeritageDrawReward( gump, reward, 30, 55 );
	gump.AddText( 135, 65, 1152, reward.label );
	gump.AddText( 24, 150, 1152, "One token will be consumed. This choice is final." );
	gump.AddButton( 24, 195, 4005, 4007, 1, 0, base + 92 );
	gump.AddText( 60, 195, 1152, "Redeem" );
	gump.AddButton( 242, 195, 4014, 4016, 1, 0, base + 93 );
	gump.AddText( 280, 195, 1152, "Back" );
	gump.Send( player.socket );
	gump.Free();
}

function HeritageRedeem( player, token, catalog, reward )
{
	if( !HeritageAvailable( player, token, catalog ) || !HeritageEraAvailable( reward.era )) return;
	var pack = player.pack;
	var item = null;
	var message = "Your reward could not be delivered. Make room and use the token again.";
	token.SetTag( "EmberHeritagePending", String( Date.now() ));
	try
	{
		item = CreateDFNItem( null, null, reward.section, 1, "ITEM", false, 0xffff, player.worldnumber, player.instanceID );
		if( !ValidateObject( item ) || item.container || item.id == 0 || item.layer == 0x0b || item.layer == 0x10 ) throw new Error( "Invalid reward item." );
		if( !HeritageInBackpack( player, token ) || !ValidateObject( pack ) || pack.serial != player.pack.serial ) throw new Error( "Token or backpack changed during redemption." );
		var weight = item.weight * Math.max( 1, item.amount );
		if( pack.totalItemCount + 1 + item.totalItemCount > pack.maxItems || pack.weight + weight > pack.weightMax || player.weight + weight > player.weightMax * 100 )
			throw new Error( "Insufficient backpack capacity." );
		item.container = pack;
		if( !ValidateObject( item.container ) || item.container.serial != pack.serial ) throw new Error( "Reward placement failed." );
		item.PlaceInPack( false );
		if( pack.totalItemCount > pack.maxItems || pack.weight > pack.weightMax || player.weight > player.weightMax * 100 ) throw new Error( "Backpack capacity exceeded." );
		item.SetTag( "EmberHeritageReward", token.serial );
		token.Delete();
		if( ValidateObject( token )) throw new Error( "Token consumption failed." );
	}
	catch( error )
	{
		// If the token was already consumed, retain the delivered reward rather
		// than taking both away. Otherwise roll back and release the reservation.
		if( !ValidateObject( token ) && HeritageInBackpack( player, item ))
		{
			player.socket.SysMessage( "You received your " + reward.label + "." );
			return;
		}
		try
		{
			if( ValidateObject( item )) item.Delete();
			if( ValidateObject( token ) && !ValidateObject( item )) token.SetTag( "EmberHeritagePending", null );
			else message = "Redemption needs staff review. Please contact staff.";
		}
		catch( rollbackError ) { message = "Redemption needs staff review. Please contact staff."; }
		Console.Warning( "Heritage token redemption failed: " + error );
		player.socket.SysMessage( message );
		return;
	}
	player.socket.SysMessage( "You received your " + reward.label + "." );
}

function onUseChecked( player, token )
{
	var catalog = HeritageCatalog( token );
	if( !ValidateObject( player ) || !player.socket ) return false;
	if( !HeritageAvailable( player, token, catalog ))
	{
		player.socket.SysMessage( "This token must be in your backpack, available for redemption, and valid for the shard era." );
		return false;
	}
	HeritageClear( player );
	player.SetTempTag( "EmberHeritageToken", token.serial );
	HeritageShowCatalog( player, catalog, 0 );
	return false;
}

function onGumpPress( socket, button )
{
	var player = socket.currentChar;
	if( !ValidateObject( player )) return;
	if( button == 0 ) { HeritageClear( player ); return; }
	var base = Number( player.GetTempTag( "EmberHeritageNonce" ));
	if( !base || button <= base || button >= base + 100 ) return;
	var token = CalcItemFromSer( Number( player.GetTempTag( "EmberHeritageToken" )) );
	var catalog = HeritageCatalog( token );
	if( Date.now() >= Number( player.GetTempTag( "EmberHeritageExpires" )) || !HeritageAvailable( player, token, catalog ))
	{
		HeritageClear( player );
		socket.SysMessage( "The redemption session expired or the token is no longer available." );
		return;
	}
	var choice = Number( player.GetTempTag( "EmberHeritageChoice" ) || 0 );
	var page = Number( player.GetTempTag( "EmberHeritagePage" ) || 0 );
	var action = button - base;
	if( !choice && ( action == 90 || action == 91 )) HeritageShowCatalog( player, catalog, page + ( action == 91 ? 1 : -1 ));
	else if( !choice && action >= 1 && action <= heritagePageSize )
	{
		var index = page * heritagePageSize + action - 1;
		if( catalog.rewards[index] && HeritageEraAvailable( catalog.rewards[index].era )) HeritageShowConfirmation( player, catalog, index );
	}
	else if( choice && action == 93 ) HeritageShowCatalog( player, catalog, page );
	else if( choice && action == 92 && catalog.rewards[choice - 1] )
	{
		HeritageClear( player ); // Invalidate before staging anything.
		HeritageRedeem( player, token, catalog, catalog.rewards[choice - 1] );
	}
}
