import styles from './Workspace.module.css';
import MenuBar from '../menu/MenuBar';
import CodePanel from '../code/CodePanel';
import SerialCard from '../serial/SerialCard';
import BoardPanel from '../board/BoardPanel';

export default function Workspace() {
  return (
    <div className={styles.app}>
      <MenuBar />
      <div className={styles.workspace}>
        <div className={styles.leftColumn}>
          <CodePanel />
          <SerialCard />
        </div>
        <BoardPanel />
      </div>
      <div className={styles.banner}>Best on a laptop or larger screen</div>
    </div>
  );
}
