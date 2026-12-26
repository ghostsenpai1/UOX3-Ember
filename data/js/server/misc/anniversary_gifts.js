// Anniversary campaign manager. Reward DFNs are intentionally separate from
// distribution; each campaign grants one complete bundle per character.
var anniversaryConfig = null;
var anniversaryConfigLoaded = false;
var anniversaryConfigFolder = "anniversary";
var anniversaryConfigFile = "anniversary_campaigns.json";
var anniversaryEras = [ "uo", "t2a", "uor", "td", "lbr", "aos", "se", "ml", "sa", "hs", "tol" ];

// Require explicit UTC timestamps, with the end of a claim window exclusive.
function AnniversaryParseUTC( value )
{
	if( typeof value != "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{3})?Z$/.test( value ))
		return NaN;
	var timestamp = Date.parse( value );
	if( !Number.isFinite( timestamp )) return NaN;
	var canonical = value.indexOf( "." ) == -1 ? value.slice( 0, -1 ) + ".000Z" : value;
	return new Date( timestamp ).toISOString() == canonical ? timestamp : NaN;
}

// Count both top-level gifts and the contents of gift bags against the limit.
function AnniversaryValidateReward( reward, label, depth )
{
	if( !reward || typeof reward.section != "string" || !/^[a-z0-9_][a-z0-9_ -]{0,79}$/i.test( reward.section ) ||
		reward.section.trim() != reward.section || reward.section.toLowerCase() == "blank" ||
		!Number.isInteger( reward.count ) || reward.count < 1 || reward.count > 50 ||
		( reward.reputationHue !== undefined && typeof reward.reputationHue != "boolean" ))
		throw new Error( label + "Invalid reward section or count." );
	var children = 0;
	if( reward.contents !== undefined )
	{
		if( depth >= 2 || !Array.isArray( reward.contents )) throw new Error( label + "Invalid gift contents." );
		for( var i = 0; i < reward.contents.length; i++ ) children += AnniversaryValidateReward( reward.contents[i], label, depth + 1 );
	}
	return reward.count * ( 1 + children );
}

function AnniversaryValidateConfig( config )
{
	if( !config || config.version !== 1 || typeof config.enabled != "boolean" || !Array.isArray( config.campaigns ))
		throw new Error( "Expected version 1, a master enabled switch, and a campaigns array." );
	var seen = {};
	for( var i = 0; i < config.campaigns.length; i++ )
	{
		var campaign = config.campaigns[i];
		if( !campaign || !Number.isInteger( campaign.anniversary ) || campaign.anniversary < 1 || campaign.anniversary > 100 || seen[campaign.anniversary] )
			throw new Error( "Invalid or duplicate anniversary number at campaign index " + i );
		seen[campaign.anniversary] = true;
		var label = "Anniversary " + campaign.anniversary + ": ";
		if( typeof campaign.enabled != "boolean" || typeof campaign.bankFallback != "boolean" ||
			anniversaryEras.indexOf( campaign.minimumEra ) == -1 || !Number.isInteger( campaign.minimumCharacterAgeDays ) ||
			campaign.minimumCharacterAgeDays < 0 || campaign.minimumCharacterAgeDays > 36500 ||
			( campaign.ageAt != "start" && campaign.ageAt != "claim" ) ||
			( campaign.delivery != "login" && campaign.delivery != "manual" ) || !Array.isArray( campaign.rewards ))
			throw new Error( label + "Invalid campaign settings." );
		campaign.startMS = campaign.startUTC === null ? null : AnniversaryParseUTC( campaign.startUTC );
		campaign.endMS = campaign.endUTC === null ? null : AnniversaryParseUTC( campaign.endUTC );
		if( ( campaign.startMS !== null && !Number.isFinite( campaign.startMS )) ||
			( campaign.endMS !== null && !Number.isFinite( campaign.endMS )) ||
			( campaign.startMS !== null && campaign.endMS !== null && campaign.endMS <= campaign.startMS ))
			throw new Error( label + "Invalid UTC claim window." );
		var count = 0;
		for( var j = 0; j < campaign.rewards.length; j++ )
		{
			count += AnniversaryValidateReward( campaign.rewards[j], label, 0 );
		}
		if( count > 50 ) throw new Error( label + "A bundle may have no more than 50 rewards including contents." );
		if( campaign.enabled && ( campaign.startMS === null || campaign.endMS === null || count == 0 ))
			throw new Error( label + "Enabled campaigns require a start, an end, and a nonempty reward bundle." );
		campaign.rewardCount = count;
	}
	return config;
}

function LoadAnniversaryConfig()
{
	// Fail closed if a reload is invalid; never continue awarding from a stale config.
	anniversaryConfig = null;
	anniversaryConfigLoaded = true;
	var file = new UOXCFile();
	var opened = false;
	try
	{
		file.Open( anniversaryConfigFile, "r", anniversaryConfigFolder, true );
		var size = file.Length();
		if( size < 0 ) throw new Error( "Unable to open the campaign file." );
		opened = true;
		if( size == 0 || size > 131072 ) throw new Error( "Campaign file is empty or exceeds 128 KiB." );
		var content = "";
		// Read in chunks instead of ReadUntil, which truncates at 511 bytes
		// and would break long JSON lines in larger reward bundles.
		while( !file.EOF() ) content += file.Read( 511 );
		anniversaryConfig = AnniversaryValidateConfig( JSON.parse( content.replace( /^\uFEFF/, "" )) );
		Console.Print( "Anniversary gifts: loaded " + anniversaryConfig.campaigns.length + " campaign(s).\n" );
		return true;
	}
	catch( error )
	{
		Console.Error( "Anniversary gifts: disabled because configuration failed: " + error );
		return false;
	}
	finally
	{
		if( opened ) file.Close();
		file.Free();
	}
}

function GetAnniversaryConfig()
{
	if( !anniversaryConfigLoaded ) LoadAnniversaryConfig();
	return anniversaryConfig;
}

function onScriptLoad()
{
	LoadAnniversaryConfig();
}

function AnniversaryClaimTag( campaign )
{
	// The number is permanent: reopening or changing dates cannot reset claims.
	return "EmberAnniversaryClaim_" + campaign.anniversary;
}

function AnniversaryGiftLabel( campaign )
{
	return "Anniversary " + campaign.anniversary;
}

function AnniversaryEligibility( player, campaign, config, now )
{
	if( !ValidateObject( player ) || player.npc || !player.socket || player.dead )
		return "Only a living, logged-in player can claim this gift.";
	if( !config || !config.enabled || !campaign.enabled ) return "This campaign is disabled.";
	var claim = String( player.GetTag( AnniversaryClaimTag( campaign )) || "" );
	if( claim.indexOf( "pending:" ) == 0 ) return "A prior claim needs staff review before it can be retried.";
	if( claim ) return "Already claimed by this character.";
	if( !campaign.rewardCount || now < campaign.startMS || now >= campaign.endMS ) return "Outside the claim period.";
	if( EraStringToNum( GetServerSetting( "CoreShardEra" )) < EraStringToNum( campaign.minimumEra ))
		return "Not available in this shard era.";
	// createdOn is a persistent character timestamp measured in epoch minutes.
	var created = Number( player.createdOn ) * 60000;
	var ageReference = campaign.ageAt == "start" ? campaign.startMS : now;
	if( !Number.isFinite( created ) || created <= 0 || created > ageReference ||
		ageReference - created < campaign.minimumCharacterAgeDays * 86400000 )
		return "Character must be at least " + campaign.minimumCharacterAgeDays + " days old " + ( campaign.ageAt == "start" ? "at the start of the campaign." : "when claiming." );
	return "";
}

function AnniversaryCanFit( player, container, bundle, backpack )
{
	if( !ValidateObject( container ) || !ValidateObject( container.container ) || container.container.serial != player.serial ) return false;
	var itemCount = 0, weight = 0;
	for( var i = 0; i < bundle.length; i++ )
	{
		if( !ValidateObject( bundle[i] )) return false;
		itemCount += 1 + Number( bundle[i].totalItemCount || 0 );
		weight += Math.max( 0, Number( bundle[i].weight ) || 0 ) * Math.max( 1, Number( bundle[i].amount ) || 1 );
	}
	if( container.totalItemCount + itemCount > container.maxItems || container.weight + weight > container.weightMax ) return false;
	// Character weight is in hundredths of a stone; weightMax is in stones.
	if( backpack && player.weight + weight > player.weightMax * 100 ) return false;
	return true;
}

function AnniversaryRollback( items )
{
	var cleaned = true;
	for( var i = items.length - 1; i >= 0; i-- )
	{
		try
		{
			if( ValidateObject( items[i] )) items[i].Delete();
			if( ValidateObject( items[i] )) cleaned = false;
		}
		catch( error ) { cleaned = false; }
	}
	return cleaned;
}

// Ember commemorative palette. Capture reputation at delivery, not at use.
function AnniversaryReputationHue( player )
{
	var tier = Math.min( 3, Math.floor( Math.max( 0, Number( player.fame )) / 2500 ));
	var karma = Number( player.karma );
	var palette = karma >= 2500 ? [ 2213, 2214, 2215, 2216 ] : karma <= -2500 ? [ 1230, 1231, 1232, 1233 ] : [ 1303, 1304, 1305, 1306 ];
	return palette[tier];
}

function AnniversaryStageReward( player, campaign, reward, staged )
{
	var item = CreateDFNItem( null, null, reward.section, 1, "ITEM", false, 0xffff, player.worldnumber, player.instanceID );
	if( ValidateObject( item )) staged.push( item );
	if( !ValidateObject( item ) || item.container || item.id == 0 || item.layer == 0x0b || item.layer == 0x10 )
		throw new Error( "Could not stage reward section " + reward.section );
	item.SetTag( "EmberAnniversaryGift", campaign.anniversary );
	if( reward.reputationHue ) item.colour = AnniversaryReputationHue( player );
	if( reward.contents && reward.contents.length )
	{
		if( item.type != 1 ) throw new Error( "Gift contents require a container: " + reward.section );
		for( var i = 0; i < reward.contents.length; i++ )
		{
			var child = reward.contents[i];
			for( var j = 0; j < child.count; j++ )
			{
				var gift = AnniversaryStageReward( player, campaign, child, staged );
				gift.container = item;
				if( !ValidateObject( gift.container ) || gift.container.serial != item.serial ) throw new Error( "Could not fill gift container." );
				gift.PlaceInPack( false );
				if( item.totalItemCount > item.maxItems || item.weight > item.weightMax ) throw new Error( "Gift container capacity exceeded." );
			}
		}
	}
	return item;
}

function ClaimAnniversaryGift( player, campaign, config )
{
	var now = Date.now();
	var reason = AnniversaryEligibility( player, campaign, config, now );
	if( reason ) return reason;
	var claimTag = AnniversaryClaimTag( campaign );
	var bundle = [];
	var staged = [];
	var destination = null;
	var destinationLabel = "backpack";
	var failure = "The gift could not be delivered. Please try again.";
	// Reserve before creating anything. A pending reservation left by a fatal
	// error must be reviewed, rather than potentially awarding duplicate items.
	player.SetTag( claimTag, "pending:" + now );
	try
	{
		for( var i = 0; i < campaign.rewards.length; i++ )
		{
			var reward = campaign.rewards[i];
			for( var j = 0; j < reward.count; j++ )
			{
				// Create detached items, one at a time. Create-in-pack may auto-stack
				// or fall back to the ground, which makes safe rollback impossible.
				bundle.push( AnniversaryStageReward( player, campaign, reward, staged ));
			}
		}
		if( AnniversaryCanFit( player, player.pack, bundle, true )) destination = player.pack;
		else if( campaign.bankFallback )
		{
			var bank = player.FindItemLayer( 29 );
			if( AnniversaryCanFit( player, bank, bundle, false ))
			{
				destination = bank;
				destinationLabel = "bank box";
			}
		}
		if( !ValidateObject( destination ))
		{
			failure = "There is not enough room for the entire gift. Make room in your backpack" + ( campaign.bankFallback ? " or bank box" : "" ) + " and try again.";
			throw new Error( "No destination with sufficient capacity." );
		}
		for( var k = 0; k < bundle.length; k++ )
		{
			var gift = bundle[k];
			gift.SetTag( "EmberAnniversaryGift", campaign.anniversary );
			gift.container = destination;
			if( !ValidateObject( gift ) || !ValidateObject( gift.container ) || gift.container.serial != destination.serial )
				throw new Error( "Gift was not placed in the intended container." );
			gift.PlaceInPack( false ); // Position in the container without auto-stacking.
		}
		if( destination.totalItemCount > destination.maxItems || destination.weight > destination.weightMax ||
			( destinationLabel == "backpack" && player.weight > player.weightMax * 100 ))
			throw new Error( "Destination exceeded its capacity during delivery." );
		player.SetTag( claimTag, "claimed:" + now );
	}
	catch( error )
	{
		if( AnniversaryRollback( staged )) player.SetTag( claimTag, null );
		else
		{
			failure = "Your gift could not be completed. Please contact staff before retrying.";
			Console.Error( "Anniversary gifts: incomplete rollback; retained pending claim for character " + player.serial );
		}
		Console.Warning( "Anniversary gifts: " + AnniversaryGiftLabel( campaign ) + " for character " + player.serial + ": " + error );
		return failure;
	}
	player.socket.SysMessage( AnniversaryGiftLabel( campaign ) + " gift delivered to your " + destinationLabel + "." );
	return "";
}

function HandleAnniversaryLogin( player )
{
	var config = GetAnniversaryConfig();
	if( !config || !config.enabled || !ValidateObject( player ) || !player.socket || player.npc || player.dead ) return;
	var manualAvailable = false;
	for( var i = 0; i < config.campaigns.length; i++ )
	{
		var campaign = config.campaigns[i];
		if( AnniversaryEligibility( player, campaign, config, Date.now() )) continue;
		if( campaign.delivery == "login" )
		{
			var reason = ClaimAnniversaryGift( player, campaign, config );
			if( reason ) player.socket.SysMessage( AnniversaryGiftLabel( campaign ) + ": " + reason + " Use 'anniversary " + campaign.anniversary + " to retry." );
		}
		else manualAvailable = true;
	}
	if( manualAvailable ) player.socket.SysMessage( "An anniversary gift is available. Use 'anniversary to view and claim it." );
}

function AnniversaryCommand( player, argument )
{
	if( !ValidateObject( player ) || !player.socket || player.npc ) return;
	var config = GetAnniversaryConfig();
	var socket = player.socket;
	if( !config || !config.enabled )
	{
		socket.SysMessage( "Anniversary gifts are not available right now." );
		return;
	}
	var input = String( argument || "" ).trim();
	var now = Date.now();
	if( input == "" )
	{
		var shown = false;
		for( var i = 0; i < config.campaigns.length; i++ )
		{
			var campaign = config.campaigns[i];
			if( !campaign.enabled || now < campaign.startMS || now >= campaign.endMS ) continue;
			shown = true;
			var reason = AnniversaryEligibility( player, campaign, config, now );
			socket.SysMessage( AnniversaryGiftLabel( campaign ) + ": " + ( reason || "Available. Use 'anniversary " + campaign.anniversary + " to claim." ));
		}
		if( !shown ) socket.SysMessage( "No anniversary campaigns are open right now." );
		return;
	}
	if( !/^\d{1,3}$/.test( input ))
	{
		socket.SysMessage( "Usage: 'anniversary [anniversary number]" );
		return;
	}
	for( var j = 0; j < config.campaigns.length; j++ )
	{
		var selected = config.campaigns[j];
		if( selected.anniversary != Number( input )) continue;
		var result = ClaimAnniversaryGift( player, selected, config );
		if( result ) socket.SysMessage( result );
		return;
	}
	socket.SysMessage( "That anniversary campaign does not exist." );
}
