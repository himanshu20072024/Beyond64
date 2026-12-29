import { useEffect, useState } from "react"
import { useParams } from "react-router-dom"
import { Chess } from "chess.js"
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, ArrowUpDown, Download } from "lucide-react"
import ChessBoard from "../components/ChessBoard"
import MoveHistory from "../components/MoveHistory"
import { toast } from "../components/Common"
import { fromPGN, position, sequence, extend } from "../utils/replay"
import { download } from "./History"
import useApi from "../hooks/useApi"

export default function Analysis() {
  const { id } = useParams()
  const { data,error } = useApi(id ? "/games/"+id : null)
  const [line,setLine] = useState(() => sequence(new Chess()))
  const [index,go] = useState(0)
  const [flipped,flip] = useState(false)
  useEffect(() => {
    if (data) {
      setLine(fromPGN(data.pgn))
      go(0)
    }
  },[data])
  if (id && !data) return <p>{error || "Loading game…"}</p>
  const fen = position(line,index)
  return <div className="match">
    <ChessBoard fen={fen} flipped={flipped} last={line.moves[index-1]}/>
    <section className="panel stack">
      <h2>{data ? data.players.w.username+" vs "+data.players.b.username : "Replay"}</h2>
      {data && <p>{data.score} · {data.reason}</p>}
      <div className="row justify-between">
        <button className="icon" title="Start" disabled={!index} onClick={() => go(0)}><ChevronsLeft/></button>
        <button className="icon" title="Previous" disabled={!index} onClick={() => go(index-1)}><ChevronLeft/></button>
        <span>{index} / {line.moves.length}</span>
        <button className="icon" title="Next" disabled={index >= line.moves.length} onClick={() => go(index+1)}><ChevronRight/></button>
        <button className="icon" title="End" disabled={index >= line.moves.length} onClick={() => go(line.moves.length)}><ChevronsRight/></button>
        <button className="icon" title="Flip board" onClick={() => flip(!flipped)}><ArrowUpDown/></button>
      </div>
      <MoveHistory moves={line.moves} index={index} go={go}/>
      {id && <button onClick={() => download(id)}><Download/>Download PGN</button>}
    </section>
  </div>
}
