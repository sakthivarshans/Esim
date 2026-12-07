import styles from './Workspace.module.css';
import MenuBar from '../menu/MenuBar';
import CodePanel from '../code/CodePanel';
import SerialCard from '../serial/SerialCard';
import BoardPanel from '../board/BoardPanel';
import BuildOutput from '../build/BuildOutput';
import ResetSketchDialog from './ResetSketchDialog';
import Shortcuts from './Shortcuts';

export default function Workspace() {
  return (
    <div className={styles.app}>
      <Shortcuts />
      <MenuBar />
      <div className={styles.workspace}>
        <div className={styles.leftColumn}>
          <CodePanel />
          <BuildOutput />
          <SerialCard />
        </div>
        <BoardPanel />
      </div>
      <div className={styles.banner}>Best on a laptop or larger screen</div>
      <ResetSketchDialog />
    </div>
  );
}
