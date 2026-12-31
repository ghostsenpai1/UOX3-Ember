// Customize these messages to suit your shard. An empty message or tip list disables it.
const messageOfTheDay = [
	"Welcome to the world of Britannia. Running on UOX3, The Ultima Offline eXperiment"
];

const playerTips = [
	"Did you know that these tips are customizable by your host?",
	"Did you know there's a command which the players can report bugs with? Just use 'REPORTBUG <text>",
	"You can find out more about UOX3 at http://www.uox3.org"
];

function onLogin( socket, pChar )
{
	const message = messageOfTheDay.join( " " ).trim();
	if( message )
		SendNotice( socket, 2, 0, message );
}

// The native 0xA7 handler has already received the complete four-byte request.
function onPacketReceive( socket, packetNum )
{
	if( packetNum !== 0xA7 || !playerTips.length )
		return true;

	const lastTip = socket.GetWord( 1 );
	const tipIndex = lastTip === 0xFFFF ? 0 : lastTip % Math.min( playerTips.length, 0xFF );
	SendNotice( socket, 0, tipIndex + 1, playerTips[tipIndex] );
	return true;
}

function SendNotice( socket, type, tipNumber, message )
{
	// 0xA6 is the classic client notice/tips window. Its lengths are byte counts.
	// Preserve the old 2047-byte text limit without splitting a UTF-8 character.
	let bytes = "";
	for( const character of message )
	{
		const encoded = unescape( encodeURIComponent( character ));
		if( bytes.length + encoded.length > 2047 )
			break;
		bytes += encoded;
	}
	if( !bytes.length )
		return;

	const packet = new Packet();
	try
	{
		packet.ReserveSize( 10 + bytes.length );
		packet.WriteByte( 0, 0xA6 );
		packet.WriteShort( 1, 10 + bytes.length );
		packet.WriteByte( 3, type );
		packet.WriteLong( 4, tipNumber );
		packet.WriteShort( 8, bytes.length );
		for( let i = 0; i < bytes.length; ++i )
			packet.WriteByte( 10 + i, bytes.charCodeAt( i ));
		socket.Send( packet );
	}
	finally
	{
		packet.Free();
	}
}
